import type { EmailType } from '@prisma/client';
import { reservationAdminPath } from '@/lib/constants/reservation-admin';
import { COLLECTION_PATH, RENTAL_TERMS_PATH, reservationConfirmationPath } from '@/lib/constants/routes';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { percentOf } from '@/lib/rental/desk/amounts';
import { summarizeLedger } from '@/lib/rental/desk/ledger';
import {
  customerRecipient,
  DELIVERY_REMINDER_STATUSES,
  isCustomerReservationEmail,
  parseReservationEmailKey,
  reminderWindow,
  RETURN_REMINDER_STATUSES,
  staleReason,
  type ReservationEmailType,
} from '@/lib/rental/reservation-emails';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { tryNormalizeSiteUrl } from '@/lib/shop/seo';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { prisma } from '@/server/db';
import type { EmailContent } from '@/server/services/email-templates';
import { buildReservationEmail, type OnlinePaymentInfo, type ReservationEmailData } from '@/server/services/reservation-email-templates';
import { queueReservationEmails } from '@/server/services/reservation-email-queue';
import { splitDeliveryAddress } from '@/server/services/reservations.service';
import { FEEDBACK_ENABLED, FEEDBACK_REFERENCE_PARAM } from '@/lib/constants/feedback';

// E-mails de la location (lot C) : composition au moment de l'envoi (la ligne `EmailNotification` ne stocke que le destinataire, jamais
// le contenu : une fiche anonymisée ne laisse rien dans la file), rappels de la tâche quotidienne, liste de la fiche du back-office.

/** Un e-mail qui ne peut ou ne doit plus partir : abandonné sans nouvel essai (la raison reste visible sur la fiche). */
export class ReservationEmailSkipped extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReservationEmailSkipped';
  }
}

const EMAIL_SELECT = {
  id: true,
  reference: true,
  status: true,
  occasion: true,
  pickupAt: true,
  returnAt: true,
  deliveryAddress: true,
  deliveryCommune: true,
  deliveryLatitude: true,
  rentalTotal: true,
  discountAmount: true,
  deliveryFee: true,
  downPayment: true,
  depositTotal: true,
  holdUntil: true,
  customerNote: true,
  settlementValidatedAt: true,
  customer: { select: { fullName: true, phone: true, email: true, anonymizedAt: true } },
  items: { orderBy: { id: 'asc' as const }, select: { nameSnapshot: true, referenceSnapshot: true, sizeSnapshot: true, rentalAmount: true, depositAmount: true } },
  payments: { select: { id: true, kind: true, amount: true, voidedAt: true, note: true, providerRef: true } },
} as const;

/** Lien absolu vers une page du site ; null sans NEXT_PUBLIC_SITE_URL (pas de lien plutôt qu'un lien faux). Lecture directe, comme l'alerte de surveillance. */
function siteLink(path: string): string | null {
  const site = tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!site) return null;
  try {
    return new URL(path, site).toString();
  } catch {
    return null;
  }
}

async function paymentInfo(type: ReservationEmailType, reservationId: string, discriminator: string | null, payments: Array<{ id: string; amount: number; note: string | null; providerRef: string | null }>): Promise<OnlinePaymentInfo | null> {
  if (type === 'RESERVATION_DOWN_PAYMENT_SELLER') {
    const payment = payments.find((entry) => entry.id === discriminator);
    if (!payment) throw new ReservationEmailSkipped('Paiement en ligne introuvable (annulé ou supprimé).');
    return { amount: payment.amount, detail: payment.note, transactionId: payment.providerRef };
  }
  if (type === 'RESERVATION_PAYMENT_REVIEW_SELLER') {
    const attempt = discriminator ? await prisma.reservationPaymentAttempt.findFirst({ where: { id: discriminator, reservationId }, select: { amount: true, reviewReason: true, providerPaymentId: true } }) : null;
    if (!attempt) throw new ReservationEmailSkipped('Tentative de paiement introuvable.');
    return { amount: attempt.amount, detail: attempt.reviewReason, transactionId: attempt.providerPaymentId };
  }
  return null;
}

export interface ComposedReservationEmail extends EmailContent {
  replyTo?: string;
}

/**
 * Compose un e-mail de la location à partir de l'état ACTUEL de la réservation. Lève `ReservationEmailSkipped` (abandon sans nouvel
 * essai) si la réservation n'existe plus, si la fiche cliente est anonymisée, ou si l'e-mail n'est plus d'actualité (rappel d'une
 * livraison passée, confirmation d'une demande annulée…). Toute autre erreur est temporaire : la file réessaiera.
 */
export async function composeReservationEmail(row: { type: EmailType; dedupeKey: string; reservationId: string | null }, now: Date = new Date()): Promise<ComposedReservationEmail> {
  const key = parseReservationEmailKey(row.dedupeKey);
  if (!key || !row.reservationId) throw new ReservationEmailSkipped('E-mail de réservation sans réservation.');
  const type = key.type;

  const [reservation, settings] = await Promise.all([
    prisma.reservation.findUnique({ where: { id: row.reservationId }, select: EMAIL_SELECT }),
    prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true, sellerWhatsApp: true, contactEmail: true, latePenaltyPercent: true } }),
  ]);
  if (!reservation) throw new ReservationEmailSkipped('Réservation introuvable.');
  if (isCustomerReservationEmail(type) && reservation.customer.anonymizedAt) throw new ReservationEmailSkipped('Fiche cliente anonymisée.');
  const stale = staleReason(type, reservation, now);
  if (stale) throw new ReservationEmailSkipped(stale);

  const summary = summarizeLedger(
    {
      status: reservation.status,
      rentalTotal: reservation.rentalTotal,
      discountAmount: reservation.discountAmount,
      deliveryFee: reservation.deliveryFee,
      downPayment: reservation.downPayment,
      depositTotal: reservation.depositTotal,
      settlementValidated: reservation.settlementValidatedAt !== null,
    },
    reservation.payments.map((payment) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null })),
  );
  const { neighborhood, address } = splitDeliveryAddress(reservation.deliveryAddress);
  const storeName = settings?.storeName ?? 'Crochet Fantaisie';
  const latePercent = settings?.latePenaltyPercent ?? 10;
  const customerEmail = customerRecipient(reservation.customer);

  const data: ReservationEmailData = {
    storeName,
    reference: reservation.reference,
    status: reservation.status,
    customerName: reservation.customer.fullName,
    customerPhone: formatPhoneDisplay(reservation.customer.phone),
    customerEmail,
    occasion: reservation.occasion,
    lines: reservation.items.map((item) => ({ name: item.nameSnapshot, reference: item.referenceSnapshot, size: item.sizeSnapshot, rentalAmount: item.rentalAmount, depositAmount: item.depositAmount })),
    pickupAt: reservation.pickupAt,
    returnAt: reservation.returnAt,
    commune: reservation.deliveryCommune,
    neighborhood,
    address,
    hasPosition: reservation.deliveryLatitude !== null,
    rentalNet: summary.rentalNet,
    discountAmount: reservation.discountAmount,
    deliveryFee: reservation.deliveryFee,
    downPayment: reservation.downPayment,
    depositTotal: reservation.depositTotal,
    rentalOutstanding: summary.rentalOutstanding,
    holdUntil: reservation.holdUntil,
    customerNote: reservation.customerNote,
    latePercent,
    latePerDay: percentOf(reservation.depositTotal, latePercent),
    links: {
      request: siteLink(reservationConfirmationPath(reservation.reference)),
      conditions: siteLink(RENTAL_TERMS_PATH),
      collection: siteLink(COLLECTION_PATH),
      admin: siteLink(reservationAdminPath(reservation.id)),
      sellerWhatsapp: settings ? whatsappLink(settings.sellerWhatsApp, `Bonjour, c’est au sujet de ma réservation ${reservation.reference}.`) : null,
      customerWhatsapp: whatsappLink(reservation.customer.phone),
      feedback: FEEDBACK_ENABLED ? siteLink(`/?${FEEDBACK_REFERENCE_PARAM}=${encodeURIComponent(reservation.reference)}`) : null,
    },
    canReply: Boolean(settings?.contactEmail),
  };

  const payment = await paymentInfo(type, reservation.id, key.discriminator, reservation.payments);
  const content = buildReservationEmail(type, data, payment);
  // Réponse à un e-mail cliente : chez Leno'o (adresse de contact) ; réponse à une alerte : chez la cliente, si elle a une adresse.
  const replyTo = isCustomerReservationEmail(type) ? settings?.contactEmail ?? undefined : type === 'RESERVATION_NEW_SELLER' ? customerEmail ?? undefined : undefined;
  return replyTo ? { ...content, replyTo } : content;
}

// ---------------------------------------------------------------------------
// Rappels de la tâche quotidienne
// ---------------------------------------------------------------------------

export interface ReminderSummary {
  deliveryEve: number;
  returnReminder: number;
}

/** Garde-fou : la tâche reste dans son temps même un jour très chargé (les suivantes passeront le lendemain). */
const REMINDER_BATCH = 200;

const REMINDER_SELECT = { id: true, reference: true, customer: { select: { email: true, anonymizedAt: true } } } as const;
const WITH_EMAIL = { customer: { email: { not: null }, anonymizedAt: null } } as const;

/**
 * Met en file les rappels de livraison (avec le solde restant) et de retour des rendez-vous d'ici la fin de demain (`reminderWindow`).
 * Rien n'est envoyé ici : l'étape « e-mails » de la tâche quotidienne vient juste après. Idempotent (clé anti-doublon).
 */
export async function queueReservationReminders(now: Date = new Date()): Promise<ReminderSummary> {
  const window = reminderWindow(now);
  const [deliveries, returns] = await Promise.all([
    prisma.reservation.findMany({
      where: { status: { in: [...DELIVERY_REMINDER_STATUSES] }, pickupAt: { gt: window.from, lt: window.to }, ...WITH_EMAIL },
      select: REMINDER_SELECT,
      orderBy: { pickupAt: 'asc' },
      take: REMINDER_BATCH,
    }),
    prisma.reservation.findMany({
      where: { status: { in: [...RETURN_REMINDER_STATUSES] }, returnAt: { gt: window.from, lt: window.to }, ...WITH_EMAIL },
      select: REMINDER_SELECT,
      orderBy: { returnAt: 'asc' },
      take: REMINDER_BATCH,
    }),
  ]);
  const deliveryEve = await queueReservationEmails(
    prisma,
    deliveries.map((reservation) => ({ type: 'RESERVATION_DELIVERY_EVE_CUSTOMER', reservationId: reservation.id, reference: reservation.reference, toEmail: customerRecipient(reservation.customer) })),
    now,
  );
  const returnReminder = await queueReservationEmails(
    prisma,
    returns.map((reservation) => ({ type: 'RESERVATION_RETURN_REMINDER_CUSTOMER', reservationId: reservation.id, reference: reservation.reference, toEmail: customerRecipient(reservation.customer) })),
    now,
  );
  return { deliveryEve, returnReminder };
}

// ---------------------------------------------------------------------------
// Fiche du back-office
// ---------------------------------------------------------------------------

export interface ReservationEmailView {
  id: string;
  type: string;
  toEmail: string;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED';
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  createdAt: string;
}

export async function listReservationEmails(reservationId: string): Promise<ReservationEmailView[]> {
  const rows = await prisma.emailNotification.findMany({
    where: { reservationId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, type: true, toEmail: true, status: true, attempts: true, lastError: true, sentAt: true, createdAt: true },
  });
  return rows.map((row) => ({ ...row, sentAt: row.sentAt?.toISOString() ?? null, createdAt: row.createdAt.toISOString() }));
}
