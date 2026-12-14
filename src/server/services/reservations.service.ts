import type { Prisma } from '@prisma/client';
import { RESERVATION_REFERENCE_PATTERN, type ReservationStatusValue } from '@/lib/constants/reservation';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { checkBooking, earliestPickupDay, occupationFor, type Occupation } from '@/lib/rental/availability';
import { formatDay } from '@/lib/rental/format';
import { rentalSlots } from '@/lib/rental/pricing';
import { buildQuote, type QuoteProblem } from '@/lib/rental/quote';
import { customerRecipient, newRequestEmails, sellerRecipient } from '@/lib/rental/reservation-emails';
import { bookingWindow } from '@/lib/rental/request';
import { DEFAULT_RENTAL_SETTINGS, type RentalSettings } from '@/lib/rental/rules';
import { requestLink } from '@/lib/shop/rental-message';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import type { ReservationCreated, ReservationQuoteView } from '@/lib/shop/reservation-types';
import type { QuoteInput, ReservationInput } from '@/lib/validation/reservation.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { discounted } from '@/lib/shop/promotion';
import { getPromoPercent } from '@/server/services/promotion.service';
import { logInfo } from '@/server/logger';
import { generateReservationReference, randomCode } from '@/server/services/order-reference';
import { queueReservationEmails } from '@/server/services/reservation-email-queue';

// Demande de réservation (CDC §3.4, §6.2, §8.3). La base est la source de vérité : la demande est enregistrée AVANT l'ouverture de WhatsApp
// (RM-15) et la robe est bloquée dans la même transaction (RM-10, RM-13, RM-51). Tout ce qui touche à l'argent et aux dates est relu et
// calculé ici (RM-02) ; le navigateur n'envoie ni prix, ni total, ni date de retour.

const TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 15_000 } as const;
/** Tentatives en cas de collision rare (référence déjà prise, ou deux premières demandes simultanées d'un même numéro). */
const MAX_ATTEMPTS = 3;
const CREATED_NOTE = 'Demande envoyée depuis le site.';
const EXPIRED_NOTE = 'Aucun acompte reçu dans le délai : la demande a expiré et les dates sont libérées (RM-13).';

/** Ce dont le service a besoin : une transaction, ou le client Prisma lui-même (devis, lectures). */
export type ReservationDb = Pick<Prisma.TransactionClient, 'storeSettings' | 'productVariant' | 'occupation' | 'reservation' | 'reservationStatusHistory' | 'customer'>;

// ---------------------------------------------------------------------------
// Réglages
// ---------------------------------------------------------------------------

const SETTINGS_SELECT = {
  storeName: true,
  sellerWhatsApp: true,
  notificationEmail: true,
  downPaymentPercent: true,
  cancelRefundPercent: true,
  latePenaltyPercent: true,
  minLeadDaysAvailable: true,
  minLeadDaysCustom: true,
  depositDueDaysAvailable: true,
  depositDueDaysCustom: true,
  holdHours: true,
  creationAdvancePercent: true,
} satisfies Prisma.StoreSettingsSelect;

interface ReservationSettings {
  storeName: string;
  sellerWhatsApp: string;
  /** Adresse des alertes de Leno'o (lot C) ; null : pas d'alerte, rien n'est bloqué. */
  notificationEmail: string | null;
  rental: RentalSettings;
}

async function requireSettings(client: Pick<ReservationDb, 'storeSettings'>): Promise<ReservationSettings> {
  const row = await client.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: SETTINGS_SELECT });
  if (!row) {
    throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Le site n’est pas encore configuré. Réessayez un peu plus tard.', { retryable: false });
  }
  const { storeName, sellerWhatsApp, notificationEmail, ...rental } = row;
  // Le battement vient de chaque exemplaire (RM-09) ; la valeur du moteur ne sert que de repli.
  return { storeName, sellerWhatsApp, notificationEmail: notificationEmail ?? null, rental: { ...DEFAULT_RENTAL_SETTINGS, ...rental } };
}

// ---------------------------------------------------------------------------
// Lecture : même fabrique pour la réponse de POST et la page de confirmation, donc le même message WhatsApp.
// ---------------------------------------------------------------------------

const RESERVATION_SELECT = {
  id: true, // pour rattacher les e-mails (lot C) ; jamais recopié dans la réponse publique (toReservationCreated choisit ses champs)
  reference: true,
  status: true,
  createdAt: true,
  pickupAt: true,
  returnAt: true,
  deliveryAddress: true,
  deliveryCommune: true,
  rentalTotal: true,
  downPayment: true,
  balance: true,
  depositTotal: true,
  depositDueAt: true,
  holdUntil: true,
  customer: { select: { fullName: true, phone: true } },
  items: { orderBy: { id: 'asc' }, select: { variantId: true, nameSnapshot: true, referenceSnapshot: true, sizeSnapshot: true, rentalAmount: true, depositAmount: true } },
} satisfies Prisma.ReservationSelect;
type ReservationRow = Prisma.ReservationGetPayload<{ select: typeof RESERVATION_SELECT }>;

/** L'adresse est enregistrée « quartier ⏎ adresse » (RM-20) : un seul champ en base, deux champs à l'écran. */
export const joinDeliveryAddress = (neighborhood: string, address: string): string => `${neighborhood}\n${address}`;

export function splitDeliveryAddress(stored: string): { neighborhood: string; address: string } {
  const [first = '', ...rest] = stored.split('\n');
  return rest.length === 0 ? { neighborhood: first, address: '' } : { neighborhood: first, address: rest.join('\n') };
}

function toReservationCreated(row: ReservationRow, settings: Pick<ReservationSettings, 'storeName' | 'sellerWhatsApp'>): ReservationCreated {
  const slots = rentalSlots(row.pickupAt, row.returnAt);
  const { neighborhood, address } = splitDeliveryAddress(row.deliveryAddress);
  const lines = row.items.map((item) => ({ name: item.nameSnapshot, reference: item.referenceSnapshot, size: item.sizeSnapshot, rentalAmount: item.rentalAmount, depositAmount: item.depositAmount }));
  const whatsappUrl = requestLink(settings.sellerWhatsApp, {
    storeName: settings.storeName,
    reference: row.reference,
    customerName: row.customer.fullName,
    phone: formatPhoneDisplay(row.customer.phone),
    pickupAt: row.pickupAt,
    returnAt: row.returnAt,
    slots,
    lines,
    rentalTotal: row.rentalTotal,
    downPayment: row.downPayment,
    depositTotal: row.depositTotal,
    commune: row.deliveryCommune ?? '',
    neighborhood,
    address,
  });
  return {
    reference: row.reference,
    status: row.status as ReservationStatusValue,
    pickupAt: row.pickupAt.toISOString(),
    returnAt: row.returnAt.toISOString(),
    slots,
    lines,
    rentalTotal: row.rentalTotal,
    downPayment: row.downPayment,
    balance: row.balance,
    depositTotal: row.depositTotal,
    depositDueAt: row.depositDueAt ? row.depositDueAt.toISOString() : null,
    holdUntil: row.holdUntil ? row.holdUntil.toISOString() : null,
    commune: row.deliveryCommune ?? '',
    neighborhood,
    address,
    whatsappUrl,
    ...(row.createdAt instanceof Date ? { createdAt: row.createdAt.toISOString() } : {}),
  };
}

/** Page de confirmation : null si la référence n'existe pas (la page ramène alors à l'accueil). */
export async function getReservationConfirmation(reference: string): Promise<ReservationCreated | null> {
  if (!RESERVATION_REFERENCE_PATTERN.test(reference)) return null;
  const row = await prisma.reservation.findUnique({ where: { reference }, select: RESERVATION_SELECT });
  if (!row) return null;
  return toReservationCreated(row, await requireSettings(prisma));
}

/** Réponse envoyée à un robot (champ piège rempli) : elle a la forme d'un succès, mais rien n'est enregistré ni bloqué. */
export function decoyReservation(now: Date = new Date()): ReservationCreated {
  return {
    reference: `LOC-${randomCode()}`,
    status: 'REQUESTED',
    pickupAt: now.toISOString(),
    returnAt: now.toISOString(),
    slots: 1,
    lines: [],
    rentalTotal: 0,
    downPayment: 0,
    balance: 0,
    depositTotal: 0,
    depositDueAt: null,
    holdUntil: null,
    neighborhood: '',
    address: '',
    whatsappUrl: null,
  };
}

// ---------------------------------------------------------------------------
// Libération des demandes expirées (RM-13, RM-51)
// ---------------------------------------------------------------------------

/**
 * Passe en « Expirée » les demandes non confirmées dont le délai est dépassé et libère leurs occupations. Appelée au moment de créer une
 * demande sur les exemplaires concernés : sans cela, le calendrier peut afficher libre une date que la contrainte d'exclusion refuse encore
 * (la ligne d'occupation existe tant qu'elle n'est pas libérée). La tâche planifiée (étape 7) appelle la même fonction sans filtre.
 * Retourne le nombre de demandes expirées.
 */
export async function releaseExpiredHolds(client: Pick<ReservationDb, 'reservation' | 'occupation' | 'reservationStatusHistory'>, now: Date, variantIds?: readonly string[]): Promise<number> {
  const stale = await client.reservation.findMany({
    where: {
      status: 'REQUESTED',
      holdUntil: { lte: now },
      ...(variantIds ? { items: { some: { variantId: { in: [...variantIds] } } } } : {}),
    },
    select: { id: true },
  });
  if (stale.length === 0) return 0;
  const ids = stale.map((reservation) => reservation.id);
  await client.occupation.updateMany({ where: { releasedAt: null, reservationItem: { reservationId: { in: ids } } }, data: { releasedAt: now } });
  await client.reservation.updateMany({ where: { id: { in: ids }, status: 'REQUESTED' }, data: { status: 'EXPIRED' } });
  await client.reservationStatusHistory.createMany({ data: ids.map((reservationId) => ({ reservationId, fromStatus: 'REQUESTED' as const, toStatus: 'EXPIRED' as const, note: EXPIRED_NOTE })) });
  return ids.length;
}

// ---------------------------------------------------------------------------
// Planification commune au devis et à la création
// ---------------------------------------------------------------------------

const VARIANT_SELECT = {
  id: true,
  label: true,
  size: true,
  bufferHours: true,
  product: { select: { id: true, name: true, reference: true, price24h: true, pricePerExtraDay: true, depositAmount: true, replacementValue: true } },
} satisfies Prisma.ProductVariantSelect;
type VariantRow = Prisma.ProductVariantGetPayload<{ select: typeof VARIANT_SELECT }>;

const validation = (field: string, message: string): HttpError => new HttpError(422, 'VALIDATION_ERROR', 'Certaines informations sont invalides.', { fields: { [field]: [message] } });

const datesTaken = (dressName?: string): HttpError =>
  new HttpError(409, 'CONFLICT', `${dressName ? `${dressName} : ces` : 'Ces'} dates viennent d’être prises. Choisissez d’autres dates ou écrivez-nous sur WhatsApp.`);

const QUOTE_PROBLEMS: Record<QuoteProblem, string> = {
  PRICE_MISSING: 'Le tarif de cette robe est à confirmer : écrivez-nous sur WhatsApp pour la réserver.',
  EXTRA_DAY_PRICE_MISSING: 'Le tarif des jours supplémentaires est à confirmer : choisissez 24 h ou écrivez-nous sur WhatsApp.',
  DEPOSIT_MISSING: 'La caution de cette robe est à confirmer : écrivez-nous sur WhatsApp pour la réserver.',
};

interface Plan {
  settings: ReservationSettings;
  window: { pickupAt: Date; returnAt: Date };
  slots: number;
  dresses: VariantRow[];
  quote: Extract<ReturnType<typeof buildQuote>, { ok: true }>;
}

/**
 * Relit en base les robes demandées, vérifie les dates (délai minimum RM-12, battement RM-49, réservations déjà planifiées RM-50) et calcule
 * les montants. N'écrit rien, sauf la libération des demandes expirées quand `releaseExpired` est vrai (création).
 */
async function planReservation(client: ReservationDb, input: QuoteInput, now: Date, options: { releaseExpired: boolean }): Promise<Plan> {
  const window = bookingWindow(input.pickupDay, input.pickupTime, input.slots);
  if (!window) throw validation('pickupDay', 'Dates invalides. Choisissez-les de nouveau dans le calendrier.');

  const settings = await requireSettings(client);
  const variantIds = input.items.map((item) => item.variantId);
  const rows = await client.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true, product: { status: 'PUBLISHED', kind: 'RENTAL' } },
    select: VARIANT_SELECT,
  });
  if (rows.length !== variantIds.length) {
    throw new HttpError(409, 'CONFLICT', 'Une des robes choisies n’est plus proposée. Rechargez la page puis réessayez.', { fields: { items: ['Une des robes choisies n’est plus proposée.'] } });
  }
  // Même ordre que la demande, pour que les lignes du récapitulatif suivent le choix de la cliente.
  const dresses = variantIds.map((id) => rows.find((row) => row.id === id) as VariantRow);
  if (new Set(dresses.map((dress) => dress.product.id)).size !== dresses.length) throw validation('items', 'Une robe apparaît deux fois dans la demande.');
  // Lot E : la remise touche le loyer (jamais la caution ni la livraison) ; les snapshots de la réservation la figent.
  const percent = await getPromoPercent();
  if (percent) {
    for (const { product } of dresses) {
      if (product.price24h !== null) product.price24h = discounted(product.price24h, percent);
      if (product.pricePerExtraDay !== null) product.pricePerExtraDay = discounted(product.pricePerExtraDay, percent);
    }
  }

  if (options.releaseExpired) await releaseExpiredHolds(client, now, variantIds);

  const rawOccupations = await client.occupation.findMany({
    where: { variantId: { in: variantIds }, releasedAt: null, blockedUntil: { gt: now } },
    select: { variantId: true, startsAt: true, blockedUntil: true, reservationItem: { select: { reservation: { select: { status: true, holdUntil: true } } } } },
  });
  const earliestDay = earliestPickupDay(now, settings.rental, 'AVAILABLE');
  for (const dress of dresses) {
    const occupations: Occupation[] = rawOccupations
      .filter((occupation) => occupation.variantId === dress.id)
      .map((occupation) => {
        const reservation = occupation.reservationItem?.reservation;
        // Seule une demande non confirmée expire (RM-13) ; une réservation confirmée ou un blocage n'a pas de fin anticipée.
        const holdUntil = reservation && reservation.status === 'REQUESTED' ? reservation.holdUntil : null;
        return { startsAt: occupation.startsAt, endsAt: occupation.blockedUntil, holdUntil };
      });
    const check = checkBooking({ pickupAt: window.pickupAt, returnAt: window.returnAt, bufferHours: dress.bufferHours, occupations, now, earliestDay });
    if (check.ok) continue;
    if (check.reason === 'TOO_SOON') throw validation('pickupDay', `Trop proche : la livraison est possible à partir du ${formatDay(earliestDay)}.`);
    if (check.reason === 'INVALID_RANGE') throw validation('pickupDay', 'Le retour doit être après la livraison.');
    throw datesTaken(dresses.length > 1 ? dress.product.name : undefined);
  }

  const quote = buildQuote({ dresses: dresses.map((dress) => dress.product), slots: input.slots, pickupAt: window.pickupAt, now, settings: settings.rental });
  if (!quote.ok) throw validation('items', QUOTE_PROBLEMS[quote.reason]);
  return { settings, window, slots: input.slots, dresses, quote };
}

// ---------------------------------------------------------------------------
// Devis : le récapitulatif calculé par le serveur, avant l'envoi
// ---------------------------------------------------------------------------

export async function quoteReservation(input: QuoteInput, now: Date = new Date()): Promise<ReservationQuoteView> {
  const plan = await planReservation(prisma, input, now, { releaseExpired: false });
  const { quote, dresses, window, settings } = plan;
  return {
    pickupAt: window.pickupAt.toISOString(),
    returnAt: window.returnAt.toISOString(),
    slots: plan.slots,
    lines: dresses.map((dress, index) => {
      const line = quote.lines[index] as { rentalAmount: number; depositAmount: number };
      return { variantId: dress.id, name: dress.product.name, reference: dress.product.reference, size: dress.size ?? dress.label, rentalAmount: line.rentalAmount, depositAmount: line.depositAmount };
    }),
    rentalTotal: quote.amounts.total,
    downPayment: quote.amounts.downPayment,
    downPaymentPercent: settings.rental.downPaymentPercent,
    balance: quote.amounts.balance,
    depositTotal: quote.amounts.deposit,
    depositDueAt: quote.depositDueAt.toISOString(),
    holdHours: settings.rental.holdHours,
    cancelRefundPercent: settings.rental.cancelRefundPercent,
    latePenaltyPercent: settings.rental.latePenaltyPercent,
  };
}

// ---------------------------------------------------------------------------
// Création
// ---------------------------------------------------------------------------

export async function createReservation(input: ReservationInput, now: Date = new Date()): Promise<{ reservation: ReservationCreated; created: boolean }> {
  const replay = await findReplay(input);
  if (replay) return { reservation: replay, created: false };

  for (let attempt = 1; ; attempt += 1) {
    try {
      const reservation = await prisma.$transaction((tx) => insertReservation(tx, input, now), TRANSACTION_OPTIONS);
      logInfo('reservation.created', { reference: reservation.reference, lines: reservation.lines.length, slots: reservation.slots });
      return { reservation, created: true };
    } catch (error) {
      // Deux demandes simultanées sur les mêmes dates : la base refuse la seconde (RM-10), jamais une double réservation.
      if (isExclusionViolation(error)) throw datesTaken();
      const targets = uniqueViolationTargets(error);
      // Deux envois simultanés avec la même clé : le second est refusé par la base, on renvoie la demande du premier.
      if (targets?.some((target) => target.includes('idempotencyKey'))) {
        const raced = await findReplay(input);
        if (raced) return { reservation: raced, created: false };
      }
      const collision = targets?.some((target) => target.includes('reference') || target.includes('phone'));
      if (!collision || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

/** RM-16 : une même clé renvoie la demande déjà créée, à condition que ce soit la même demande. */
async function findReplay(input: ReservationInput): Promise<ReservationCreated | null> {
  const row = await prisma.reservation.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: RESERVATION_SELECT });
  if (!row) return null;
  if (!isSameRequest(row, input)) {
    throw new HttpError(409, 'CONFLICT', 'Cette demande a déjà été envoyée avec d’autres informations. Rouvrez la fiche de la robe puis réessayez.');
  }
  return toReservationCreated(row, await requireSettings(prisma));
}

function isSameRequest(row: ReservationRow, input: ReservationInput): boolean {
  const window = bookingWindow(input.pickupDay, input.pickupTime, input.slots);
  if (!window || row.customer.phone !== input.phoneE164) return false;
  if (row.pickupAt.getTime() !== window.pickupAt.getTime() || row.returnAt.getTime() !== window.returnAt.getTime()) return false;
  const stored = new Set(row.items.map((item) => item.variantId));
  return stored.size === input.items.length && input.items.every((item) => stored.has(item.variantId));
}

async function insertReservation(tx: Prisma.TransactionClient, input: ReservationInput, now: Date): Promise<ReservationCreated> {
  const plan = await planReservation(tx, input, now, { releaseExpired: true });
  const { settings, window, quote, dresses } = plan;

  // Fiche cliente retrouvée ou créée par téléphone (RM-17). Les coordonnées les plus récentes l'emportent.
  const customer = await tx.customer.upsert({
    where: { phone: input.phoneE164 },
    create: { fullName: input.fullName, phone: input.phoneE164, email: input.email ?? null },
    update: { trashedAt: null, fullName: input.fullName, ...(input.email ? { email: input.email } : {}) },
    select: { id: true, email: true, anonymizedAt: true },
  });

  const row = await tx.reservation.create({
    data: {
      reference: generateReservationReference(),
      idempotencyKey: input.idempotencyKey,
      customerId: customer.id,
      mode: 'EVENT',
      occasion: input.occasion ?? null,
      pickupAt: window.pickupAt,
      returnAt: window.returnAt,
      deliveryAddress: joinDeliveryAddress(input.neighborhood, input.address),
      deliveryCommune: input.commune,
      // Position GPS facultative : jamais renvoyée par la page de confirmation (publique, par référence).
      deliveryLatitude: input.deliveryPosition?.latitude ?? null,
      deliveryLongitude: input.deliveryPosition?.longitude ?? null,
      status: 'REQUESTED',
      rentalTotal: quote.amounts.total,
      downPayment: quote.amounts.downPayment,
      balance: quote.amounts.balance,
      depositTotal: quote.amounts.deposit,
      depositDueAt: quote.depositDueAt,
      holdUntil: quote.holdUntil,
      termsAcceptedAt: now,
      customerNote: input.customerNote ?? null,
      // RM-04 : chaque ligne garde un instantané du nom, de la taille et des tarifs. RM-10 : l'occupation est créée dans la même
      // transaction ; la contrainte d'exclusion de la base refuse tout chevauchement (erreur 23P01, traduite en 409 par l'appelant).
      items: {
        create: dresses.map((dress, index) => {
          const line = quote.lines[index] as { rentalAmount: number; depositAmount: number };
          const occupation = occupationFor(window.pickupAt, window.returnAt, dress.bufferHours);
          return {
            productId: dress.product.id,
            variantId: dress.id,
            kind: 'AVAILABLE' as const,
            nameSnapshot: dress.product.name,
            referenceSnapshot: dress.product.reference,
            sizeSnapshot: dress.size ?? dress.label,
            price24hSnapshot: dress.product.price24h as number, // non nul : buildQuote refuse une robe sans tarif
            pricePerExtraDaySnapshot: dress.product.pricePerExtraDay,
            rentalAmount: line.rentalAmount,
            depositAmount: line.depositAmount,
            replacementValueSnapshot: dress.product.replacementValue,
            occupations: { create: [{ variantId: dress.id, startsAt: occupation.startsAt, blockedUntil: occupation.endsAt, type: 'RESERVATION' as const }] },
          };
        }),
      },
      history: { create: [{ fromStatus: null, toStatus: 'REQUESTED', note: CREATED_NOTE }] },
    },
    select: RESERVATION_SELECT,
  });

  // E-mails (lot C) : alerte à Leno'o et accusé à la cliente (si sa fiche a une adresse), mis en file dans la MÊME transaction. L'envoi
  // vient après (route de la demande), la tâche quotidienne reprend les échecs : la demande ne dépend jamais d'un e-mail.
  await queueReservationEmails(
    tx,
    newRequestEmails({ reservationId: row.id, reference: row.reference, sellerEmail: sellerRecipient(settings.notificationEmail), customerEmail: customerRecipient(customer) }),
    now,
  );
  return toReservationCreated(row, settings);
}

// ---------------------------------------------------------------------------
// Erreurs de la base
// ---------------------------------------------------------------------------

/** Violation de la contrainte d'exclusion `occupation_no_overlap` (CDC §9.3) : PostgreSQL 23P01, selon la version de Prisma sous des formes variées. */
export function isExclusionViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { code, message, meta } = error as { code?: unknown; message?: unknown; meta?: { code?: unknown } };
  if (code === '23P01' || meta?.code === '23P01') return true;
  return typeof message === 'string' && /23P01|occupation_no_overlap|exclusion constraint/i.test(message);
}

function uniqueViolationTargets(error: unknown): string[] | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, meta } = error as { code?: unknown; meta?: { target?: unknown } };
  if (code !== 'P2002') return null;
  const target = meta?.target;
  if (Array.isArray(target)) return target.map(String);
  return typeof target === 'string' ? [target] : [];
}
