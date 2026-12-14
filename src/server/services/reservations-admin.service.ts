import { Prisma } from '@prisma/client';
import { ADMIN_PAGE_SIZE, RESERVATION_FILTERS, type ReservationFilterKey } from '@/lib/constants/reservation-admin';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { percentOf, checkDiscount } from '@/lib/rental/desk/amounts';
import { parseDeliveryPosition } from '@/lib/rental/delivery-position';
import { proposeCancellation } from '@/lib/rental/desk/cancellation';
import { buildContractData, contractIsStale, parseContractData, type ContractData } from '@/lib/rental/desk/contract';
import { MIN_INSPECTION_PHOTOS, checkPhotoCount } from '@/lib/rental/desk/inspection';
import { CHARGE_KINDS, PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, RESERVATION_STATUS_LABELS, type ChargeKind, type InspectionOutcomeValue, type RentalPaymentKindValue } from '@/lib/rental/desk/labels';
import { checkManualPayment, summarizeLedger, type LedgerLine, type LedgerReservation, type LedgerSummary } from '@/lib/rental/desk/ledger';
import { canCancel, canExtendHold, closeChecklist, deliveryChecklist, findTransition, transitionsFor, type LifecycleItem, type LifecycleReservation } from '@/lib/rental/desk/lifecycle';
import { buildMessage, messageLink, messagesFor, MESSAGE_LABELS, parsePaymentNumbers, type MessageContext } from '@/lib/rental/desk/messages';
import { proposeSettlement, type SettlementItem } from '@/lib/rental/desk/settlement';
import { depositRefundDeadline, isRefundOverdue, isReturnLate } from '@/lib/rental/desk/today';
import type { ReservationDetailView, ReservationRowView } from '@/lib/rental/desk/views';
import { HOUR_MS, DAY_MS, DEFAULT_RENTAL_SETTINGS, type RentalSettings } from '@/lib/rental/rules';
import { computeAmounts, rentalSlots } from '@/lib/rental/pricing';
import { parseDay } from '@/lib/rental/request';
import { customerRecipient, sellerRecipient } from '@/lib/rental/reservation-emails';
import type { ActionOf, ReservationAction } from '@/lib/validation/reservation-admin.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { logInfo } from '@/server/logger';
import { assertImagesAreOurs } from '@/server/services/products.service';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';
import { queueReservationEmails } from '@/server/services/reservation-email-queue';
import { splitDeliveryAddress } from '@/server/services/reservations.service';

// Back-office des réservations (CDC §7.1, §19.4, étape 6). Une seule porte d'écriture : `applyReservationAction`. Chaque action :
//  1. verrouille la réservation (SELECT … FOR UPDATE) : deux gestes simultanés ne passent pas tous les deux les mêmes vérifications ;
//  2. revérifie TOUTES les règles côté serveur (RM-02) : le navigateur ne décide ni d'un statut, ni d'un montant calculé ;
//  3. écrit, recalcule les statuts de paiement et de caution (RM-22) et journalise (RM-21, journal d'audit).
// Les statuts de paiement et de caution ne se saisissent jamais : ils sont recalculés à partir des lignes de paiement et copiés dans les
// colonnes `paymentStatus` et `depositStatus` (lisibles par les listes et l'écran « Aujourd'hui »).

const TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 20_000 } as const;
type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Chargement
// ---------------------------------------------------------------------------

const LOAD_SELECT = {
  id: true,
  reference: true,
  status: true,
  paymentStatus: true,
  depositStatus: true,
  mode: true,
  occasion: true,
  pickupAt: true,
  returnAt: true,
  deliveryAddress: true,
  deliveryCommune: true,
  deliveryLatitude: true,
  deliveryLongitude: true,
  rentalTotal: true,
  discountAmount: true,
  discountReason: true,
  deliveryFee: true,
  downPayment: true,
  balance: true,
  depositTotal: true,
  depositDueAt: true,
  holdUntil: true,
  idChecked: true,
  idType: true,
  contractData: true,
  contractIssuedAt: true,
  contractSignedAt: true,
  customerNote: true,
  internalNote: true,
  cancelledAt: true,
  cancelReason: true,
  pickedUpAt: true,
  returnedAt: true,
  closedAt: true,
  settlementValidatedAt: true,
  depositRefundDueAt: true,
  createdAt: true,
  customer: { select: { id: true, fullName: true, phone: true, email: true, anonymizedAt: true } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      productId: true,
      variantId: true,
      kind: true,
      customMeasurements: true,
      nameSnapshot: true,
      referenceSnapshot: true,
      sizeSnapshot: true,
      rentalAmount: true,
      depositAmount: true,
      replacementValueSnapshot: true,
      inspections: { select: { id: true, stage: true, photos: true, outcome: true, damageAmount: true, cleaningAmount: true, notes: true, inspectedAt: true } },
    },
  },
  payments: { orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }], select: { id: true, kind: true, method: true, amount: true, receivedAt: true, providerRef: true, note: true, voidedAt: true, voidReason: true } },
  history: { orderBy: { createdAt: 'desc' }, take: 50, select: { fromStatus: true, toStatus: true, note: true, createdAt: true } },
} satisfies Prisma.ReservationSelect;
type Row = Prisma.ReservationGetPayload<{ select: typeof LOAD_SELECT }>;

const SETTINGS_SELECT = {
  storeName: true,
  sellerWhatsApp: true,
  notificationEmail: true,
  legalName: true,
  contactPhone: true,
  paymentNumbers: true,
  depositRefundHours: true,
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

interface AdminSettings {
  storeName: string;
  sellerWhatsApp: string;
  /** Adresse des alertes de Leno'o (lot C) ; null : pas d'alerte. */
  notificationEmail: string | null;
  legalName: string | null;
  contactPhone: string | null;
  paymentNumbers: unknown;
  depositRefundHours: number;
  rental: RentalSettings;
}

async function loadSettings(client: Pick<Tx, 'storeSettings'>): Promise<AdminSettings> {
  const row = await client.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: SETTINGS_SELECT });
  if (!row) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Les réglages de la boutique ne sont pas encore créés (lance `npm run db:seed`).', { retryable: false });
  const { storeName, sellerWhatsApp, notificationEmail, legalName, contactPhone, paymentNumbers, depositRefundHours, ...rental } = row;
  return { storeName, sellerWhatsApp, notificationEmail: notificationEmail ?? null, legalName, contactPhone, paymentNumbers, depositRefundHours, rental: { ...DEFAULT_RENTAL_SETTINGS, ...rental } };
}

const notFound = (): HttpError => new HttpError(404, 'NOT_FOUND', 'Réservation introuvable.');
const conflict = (message: string): HttpError => new HttpError(409, 'CONFLICT', message);
const invalid = (field: string, message: string): HttpError => new HttpError(422, 'VALIDATION_ERROR', message, { fields: { [field]: [message] } });

/** Verrou de ligne : deux actions simultanées sur la même réservation s'exécutent l'une après l'autre. */
async function lockReservation(tx: Tx, id: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Reservation" WHERE "id" = ${id} FOR UPDATE`;
  if (rows.length === 0) throw notFound();
}

async function loadRow(tx: Tx, id: string): Promise<Row> {
  const row = await tx.reservation.findUnique({ where: { id }, select: LOAD_SELECT });
  if (!row) throw notFound();
  return row;
}

// ---------------------------------------------------------------------------
// Conversions vers le moteur pur
// ---------------------------------------------------------------------------

const ledgerReservation = (row: Row): LedgerReservation => ({
  status: row.status,
  rentalTotal: row.rentalTotal,
  discountAmount: row.discountAmount,
  deliveryFee: row.deliveryFee,
  downPayment: row.downPayment,
  depositTotal: row.depositTotal,
  settlementValidated: row.settlementValidatedAt !== null,
});
const ledgerLines = (row: Row): LedgerLine[] => row.payments.map((payment) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null }));
const summarize = (row: Row): LedgerSummary => summarizeLedger(ledgerReservation(row), ledgerLines(row));

const findInspection = (item: Row['items'][number], stage: 'DEPARTURE' | 'RETURN') => item.inspections.find((inspection) => inspection.stage === stage) ?? null;

const lifecycleItems = (row: Row): LifecycleItem[] =>
  row.items.map((item) => ({
    id: item.id,
    name: item.nameSnapshot,
    size: item.sizeSnapshot,
    kind: item.kind,
    hasVariant: item.variantId !== null,
    departurePhotos: findInspection(item, 'DEPARTURE')?.photos.length ?? 0,
    returnInspected: findInspection(item, 'RETURN') !== null,
  }));

const lifecycleReservation = (row: Row): LifecycleReservation => ({
  status: row.status,
  idChecked: row.idChecked,
  contractSigned: row.contractSignedAt !== null,
  settlementValidated: row.settlementValidatedAt !== null,
  items: lifecycleItems(row),
});

const settlementItems = (row: Row): SettlementItem[] =>
  row.items.flatMap((item) => {
    const inspection = findInspection(item, 'RETURN');
    if (!inspection) return [];
    return [
      {
        itemId: item.id,
        name: item.nameSnapshot,
        outcome: inspection.outcome as InspectionOutcomeValue,
        rentalAmount: item.rentalAmount,
        depositAmount: item.depositAmount,
        replacementValue: item.replacementValueSnapshot,
        cleaningAmount: inspection.cleaningAmount,
        damageAmount: inspection.damageAmount,
      },
    ];
  });

const isCharge = (kind: RentalPaymentKindValue): boolean => (CHARGE_KINDS as readonly string[]).includes(kind);

// ---------------------------------------------------------------------------
// Écriture commune : journal, statuts calculés, confirmation automatique
// ---------------------------------------------------------------------------

interface Ctx {
  now: Date;
  actorId: string | null;
  settings: AdminSettings;
}

async function pushHistory(tx: Tx, reservationId: string, from: Row['status'] | null, to: Row['status'], ctx: Ctx, note: string): Promise<void> {
  await tx.reservationStatusHistory.create({ data: { reservationId, fromStatus: from, toStatus: to, actorId: ctx.actorId, note } });
}

/**
 * RM-46 : à la confirmation d'une ligne sur mesure, l'exemplaire est CRÉÉ en état « En confection », avec une occupation de la confirmation
 * jusqu'au retour + battement, dans la même transaction. Il reste inactif (invisible sur le site) jusqu'au premier retour (D-35).
 */
async function materializeMadeToMeasure(tx: Tx, row: Row, ctx: Ctx): Promise<void> {
  for (const item of row.items) {
    if (item.kind !== 'MADE_TO_MEASURE' || item.variantId !== null) continue;
    const variant = await tx.productVariant.create({
      data: {
        productId: item.productId,
        // Le libellé est unique par robe : la référence de la réservation le rend unique (une seule ligne par robe et par demande).
        label: `Sur mesure ${row.reference}`,
        size: item.sizeSnapshot,
        measurements: item.customMeasurements === null ? Prisma.DbNull : (item.customMeasurements as Prisma.InputJsonValue),
        condition: 'En confection',
        isActive: false,
        position: 999,
      },
      select: { id: true, bufferHours: true },
    });
    await tx.reservationItem.update({ where: { id: item.id }, data: { variantId: variant.id } });
    await tx.occupation.create({
      data: {
        variantId: variant.id,
        startsAt: ctx.now,
        blockedUntil: new Date(row.returnAt.getTime() + variant.bufferHours * HOUR_MS),
        type: 'RESERVATION',
        reservationItemId: item.id,
      },
    });
  }
}

/**
 * Recalcule les statuts de paiement et de caution à partir des lignes (RM-22) et confirme la réservation dès que l'acompte est reçu.
 * La confirmation automatique est une protection : sans elle, une demande payée mais pas encore « confirmée » serait expirée au bout de 48 h
 * et ses dates libérées (RM-13).
 */
async function syncDerived(tx: Tx, id: string, ctx: Ctx): Promise<Row> {
  let row = await loadRow(tx, id);
  let summary = summarize(row);

  if (row.status === 'REQUESTED' && summary.rentalReceived >= row.downPayment) {
    await tx.reservation.update({ where: { id }, data: { status: 'CONFIRMED', holdUntil: null } });
    await pushHistory(tx, id, 'REQUESTED', 'CONFIRMED', ctx, 'Acompte reçu : réservation confirmée, les dates sont acquises.');
    // Lot C : « réservation confirmée » à la cliente (si sa fiche a une adresse), en file dans la même transaction.
    await queueReservationEmails(tx, [{ type: 'RESERVATION_CONFIRMED_CUSTOMER', reservationId: id, reference: row.reference, toEmail: customerRecipient(row.customer) }], ctx.now);
    row = await loadRow(tx, id);
    if (row.items.some((item) => item.kind === 'MADE_TO_MEASURE' && item.variantId === null)) {
      await materializeMadeToMeasure(tx, row, ctx);
      row = await loadRow(tx, id);
    }
    summary = summarize(row);
  }

  if (row.paymentStatus !== summary.paymentStatus || row.depositStatus !== summary.depositStatus) {
    await tx.reservation.update({ where: { id }, data: { paymentStatus: summary.paymentStatus, depositStatus: summary.depositStatus } });
    row = await loadRow(tx, id);
  }
  return row;
}

/** Jour saisi pour un paiement reçu : midi ce jour-là, sans jamais dépasser maintenant ; un jour futur est refusé. */
function resolveReceivedAt(day: string | undefined, now: Date): Date {
  if (!day) return now;
  const start = parseDay(day);
  if (!start) throw invalid('receivedOn', 'Date invalide.');
  if (start.getTime() >= Math.floor(now.getTime() / DAY_MS) * DAY_MS + DAY_MS) throw invalid('receivedOn', 'La date de réception ne peut pas être dans le futur.');
  return new Date(Math.min(now.getTime(), start.getTime() + 12 * HOUR_MS));
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

async function doTransition(tx: Tx, row: Row, action: ActionOf<'transition'>, ctx: Ctx): Promise<void> {
  const found = findTransition(lifecycleReservation(row), summarize(row), row.depositTotal, action.to);
  if (!found) throw conflict(`Passage impossible : la réservation est « ${RESERVATION_STATUS_LABELS[row.status]} ».`);
  if (found.blocked.length > 0) throw new HttpError(409, 'CONFLICT', found.blocked[0] as string, { fields: { status: found.blocked } });

  const data: Prisma.ReservationUpdateInput = { status: action.to };
  if (action.to === 'PICKED_UP') data.pickedUpAt = ctx.now;
  if (action.to === 'RETURNED') {
    data.returnedAt = ctx.now;
    data.depositRefundDueAt = depositRefundDeadline(ctx.now, ctx.settings.depositRefundHours);
  }
  if (action.to === 'CLOSED') data.closedAt = ctx.now;
  await tx.reservation.update({ where: { id: row.id }, data });

  if (action.to === 'CLOSED') {
    // D-35 : une robe sur mesure rejoint le stock après son premier retour, si elle est revenue en état d'être reprêtée.
    for (const item of row.items) {
      const outcome = findInspection(item, 'RETURN')?.outcome;
      if (item.kind === 'MADE_TO_MEASURE' && item.variantId && (outcome === 'GOOD' || outcome === 'DIRTY')) {
        await tx.productVariant.update({ where: { id: item.variantId }, data: { isActive: true, condition: null } });
      }
    }
  }

  // Lot C : remerciement à la cliente après la clôture (si sa fiche a une adresse).
  if (action.to === 'CLOSED') {
    await queueReservationEmails(tx, [{ type: 'RESERVATION_THANKS_CUSTOMER', reservationId: row.id, reference: row.reference, toEmail: customerRecipient(row.customer) }], ctx.now);
  }

  const note = action.note ?? `${found.label}.`;
  await pushHistory(tx, row.id, row.status, action.to, ctx, note);
  await recordAudit(tx, 'reservation.transition', ctx.actorId, { reference: row.reference, from: row.status, to: action.to });
}

async function doPayment(tx: Tx, row: Row, action: ActionOf<'payment'>, ctx: Ctx): Promise<void> {
  const check = checkManualPayment(ledgerReservation(row), summarize(row), action.kind, action.amount);
  if (!check.ok) throw invalid('amount', check.message);
  const receivedAt = resolveReceivedAt(action.receivedOn, ctx.now);
  await tx.reservationPayment.create({
    data: {
      reservationId: row.id,
      kind: action.kind,
      method: action.method,
      amount: action.amount,
      receivedAt,
      providerRef: action.providerRef ?? null,
      note: action.note ?? null,
      recordedById: ctx.actorId,
    },
  });
  await recordAudit(tx, 'reservation.payment', ctx.actorId, { reference: row.reference, kind: action.kind, method: action.method, amount: action.amount });
}

async function doVoidPayment(tx: Tx, row: Row, action: ActionOf<'void-payment'>, ctx: Ctx): Promise<void> {
  const payment = row.payments.find((entry) => entry.id === action.paymentId);
  if (!payment) throw new HttpError(404, 'NOT_FOUND', 'Ligne de paiement introuvable.');
  if (payment.voidedAt) throw conflict('Cette ligne est déjà annulée.');
  if (row.status === 'CLOSED') throw conflict('La réservation est clôturée : ses paiements ne se modifient plus.');
  if (isCharge(payment.kind)) throw conflict('Une retenue ou une pénalité s’annule en revalidant le décompte du retour.');

  // Après l'annulation de la ligne, rien ne doit avoir été rendu qui n'ait été reçu.
  const without = summarizeLedger(
    ledgerReservation(row),
    ledgerLines(row).map((line, index) => (row.payments[index]?.id === payment.id ? { ...line, voided: true } : line)),
  );
  if (without.rentalReceived < without.rentalRefunded) throw conflict('Annule d’abord le remboursement de la location enregistré après ce paiement.');
  if (without.depositReceived < without.depositRefunded) throw conflict('Annule d’abord la restitution de la caution enregistrée après cette réception.');

  await tx.reservationPayment.update({ where: { id: payment.id }, data: { voidedAt: ctx.now, voidReason: action.reason } });
  await recordAudit(tx, 'reservation.payment.void', ctx.actorId, { reference: row.reference, paymentId: payment.id, kind: payment.kind, amount: payment.amount, reason: action.reason });

  // Un acompte annulé redevient « attendu » : la demande est de nouveau non confirmée et bloque la robe 48 h (sauf sur mesure : l'exemplaire existe déjà).
  const hasMadeToMeasure = row.items.some((item) => item.kind === 'MADE_TO_MEASURE');
  if (row.status === 'CONFIRMED' && payment.kind === 'DOWN_PAYMENT' && !hasMadeToMeasure && without.rentalReceived < row.downPayment) {
    await tx.reservation.update({ where: { id: row.id }, data: { status: 'REQUESTED', holdUntil: new Date(ctx.now.getTime() + ctx.settings.rental.holdHours * HOUR_MS) } });
    await pushHistory(tx, row.id, 'CONFIRMED', 'REQUESTED', ctx, `Acompte annulé (${action.reason}) : la demande redevient non confirmée.`);
  }
}

async function doAdjust(tx: Tx, row: Row, action: ActionOf<'adjust'>, ctx: Ctx): Promise<void> {
  if (!(['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'] as const).includes(row.status as 'REQUESTED')) throw conflict('Remise et frais de livraison ne se modifient plus une fois la robe livrée.');
  const discountReason = action.discountReason ?? null;
  const check = checkDiscount(row.rentalTotal, action.discountAmount, discountReason);
  if (!check.ok) throw invalid('discountAmount', check.message ?? 'Remise invalide.');

  const rentalNet = row.rentalTotal - action.discountAmount;
  const amounts = computeAmounts({ rental: rentalNet, deposit: row.depositTotal }, ctx.settings.rental);
  const due = rentalNet + (action.deliveryFee ?? 0);
  const summary = summarize(row);
  if (due < summary.rentalReceived) throw invalid('discountAmount', 'La cliente a déjà payé davantage : rembourse la différence plutôt que de baisser le montant dû.');

  await tx.reservation.update({
    where: { id: row.id },
    data: {
      discountAmount: action.discountAmount,
      discountReason: action.discountAmount > 0 ? discountReason : null,
      deliveryFee: action.deliveryFee,
      downPayment: amounts.downPayment,
      balance: amounts.balance,
    },
  });
  await recordAudit(tx, 'reservation.adjust', ctx.actorId, {
    reference: row.reference,
    discountAmount: action.discountAmount,
    discountReason: discountReason ?? null,
    deliveryFee: action.deliveryFee,
  });
}

async function doChecks(tx: Tx, row: Row, action: ActionOf<'checks'>, ctx: Ctx): Promise<void> {
  if (!(['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'] as const).includes(row.status as 'REQUESTED')) throw conflict('Les contrôles de la remise ne se modifient plus une fois la robe livrée.');
  if (action.contractSigned && row.contractIssuedAt === null) throw invalid('contractSigned', 'Génère d’abord le contrat PDF avant de le marquer signé.');
  await tx.reservation.update({
    where: { id: row.id },
    data: {
      idChecked: action.idChecked,
      // P-05 : le type de pièce seulement, jamais de copie ni de numéro.
      idType: action.idChecked ? (action.idType ?? null) : null,
      contractSignedAt: action.contractSigned ? (row.contractSignedAt ?? ctx.now) : null,
    },
  });
  await recordAudit(tx, 'reservation.checks', ctx.actorId, { reference: row.reference, idChecked: action.idChecked, idType: action.idType ?? null, contractSigned: action.contractSigned });
}

async function doCancel(tx: Tx, row: Row, action: ActionOf<'cancel'>, ctx: Ctx): Promise<void> {
  if (!canCancel(row.status)) throw conflict('Une réservation ne s’annule plus une fois la robe livrée : passe par le retour.');
  const summary = summarize(row);
  const proposal = proposeCancellation({
    lines: row.items.map((item) => ({ kind: item.kind, rentalAmount: item.rentalAmount })),
    discountAmount: row.discountAmount,
    downPaymentReceived: summary.downPaymentReceived,
    balanceReceived: summary.balanceReceived,
    rentalRefunded: summary.rentalRefunded,
    depositRefundable: summary.depositRefundable,
    refundPercent: ctx.settings.rental.cancelRefundPercent,
  });

  const differs = action.downPaymentRefund !== proposal.downPaymentRefund || action.depositRefund !== proposal.depositRefund || action.extraRefund !== 0;
  if (differs && !action.adjustmentNote) throw invalid('adjustmentNote', 'Indique pourquoi tu t’écartes du montant calculé (règle d’annulation).');
  if (action.downPaymentRefund + action.extraRefund > summary.rentalReceived - summary.rentalRefunded) throw invalid('downPaymentRefund', 'Tu ne peux pas rembourser plus que ce qui a été reçu.');
  if (action.depositRefund > summary.depositRefundable) throw invalid('depositRefund', 'Tu ne peux pas rendre plus de caution que ce qui a été reçu.');

  const suffix = action.adjustmentNote ? ` — ${action.adjustmentNote}` : '';
  const lines: Prisma.ReservationPaymentCreateManyInput[] = [];
  if (action.downPaymentRefund > 0) lines.push({ reservationId: row.id, kind: 'REFUND', method: action.method, amount: action.downPaymentRefund, note: `Annulation : part de l’acompte restituée${suffix}`, recordedById: ctx.actorId, receivedAt: ctx.now });
  if (action.extraRefund > 0) lines.push({ reservationId: row.id, kind: 'REFUND', method: action.method, amount: action.extraRefund, note: `Annulation : solde remboursé${suffix}`, recordedById: ctx.actorId, receivedAt: ctx.now });
  if (action.depositRefund > 0) lines.push({ reservationId: row.id, kind: 'DEPOSIT_REFUNDED', method: action.method, amount: action.depositRefund, note: `Annulation : caution restituée${suffix}`, recordedById: ctx.actorId, receivedAt: ctx.now });
  if (lines.length > 0) await tx.reservationPayment.createMany({ data: lines });

  // Les dates se libèrent : les occupations restent pour l'historique mais ne bloquent plus (CDC §9.3).
  await tx.occupation.updateMany({ where: { releasedAt: null, reservationItem: { reservationId: row.id } }, data: { releasedAt: ctx.now } });
  await tx.reservation.update({ where: { id: row.id }, data: { status: 'CANCELLED', cancelledAt: ctx.now, cancelReason: action.reason, holdUntil: null, depositRefundDueAt: null } });
  await pushHistory(tx, row.id, row.status, 'CANCELLED', ctx, `Annulée : ${action.reason}.`);
  await recordAudit(tx, 'reservation.cancel', ctx.actorId, {
    reference: row.reference,
    reason: action.reason,
    downPaymentRefund: action.downPaymentRefund,
    extraRefund: action.extraRefund,
    depositRefund: action.depositRefund,
    adjusted: differs,
  });
}

async function doInspection(tx: Tx, row: Row, action: ActionOf<'inspection'>, ctx: Ctx): Promise<void> {
  const item = row.items.find((entry) => entry.id === action.itemId);
  if (!item) throw new HttpError(404, 'NOT_FOUND', 'Robe introuvable dans cette réservation.');
  if (action.stage === 'DEPARTURE' && !(['CONFIRMED', 'IN_PRODUCTION', 'READY'] as const).includes(row.status as 'CONFIRMED')) {
    throw conflict('Les photos de départ se prennent avant la livraison, une fois la réservation confirmée.');
  }
  if (action.stage === 'RETURN' && row.status !== 'RETURNED') throw conflict('Les photos du retour se prennent une fois la robe marquée « Rendue ».');
  if (!item.variantId) throw conflict('Cette robe sur mesure n’existe pas encore : confirme d’abord la réservation.');

  const count = checkPhotoCount(action.photos.length);
  if (!count.ok) throw invalid('photos', count.message);
  assertImagesAreOurs(action.photos);

  const outcome = action.stage === 'DEPARTURE' ? 'GOOD' : action.outcome;
  const data = {
    photos: action.photos.map((photo) => photo.url),
    outcome,
    damageAmount: outcome === 'DAMAGE' ? (action.damageAmount ?? null) : null,
    cleaningAmount: outcome === 'DIRTY' ? (action.cleaningAmount ?? null) : null,
    notes: action.notes ?? null,
    inspectedById: ctx.actorId,
    inspectedAt: ctx.now,
  };
  await tx.inspection.upsert({
    where: { reservationItemId_stage: { reservationItemId: item.id, stage: action.stage } },
    create: { reservationItemId: item.id, stage: action.stage, ...data },
    update: data,
  });
  // Un contrôle du retour modifié après validation oblige à revalider le décompte : les montants proposés viennent de ce contrôle.
  if (action.stage === 'RETURN' && row.settlementValidatedAt) await tx.reservation.update({ where: { id: row.id }, data: { settlementValidatedAt: null } });
  await recordAudit(tx, 'reservation.inspection', ctx.actorId, { reference: row.reference, item: item.nameSnapshot, stage: action.stage, outcome, photos: action.photos.length });
}

async function doSettle(tx: Tx, row: Row, action: ActionOf<'settle'>, ctx: Ctx): Promise<void> {
  if (row.status !== 'RETURNED') throw conflict('Le décompte se valide une fois la robe marquée « Rendue ».');
  const uninspected = row.items.filter((item) => item.variantId && !findInspection(item, 'RETURN'));
  if (uninspected.length > 0) throw conflict(`Contrôle du retour manquant : ${uninspected.map((item) => item.nameSnapshot).join(', ')}.`);
  if (row.payments.some((payment) => payment.kind === 'DEPOSIT_REFUNDED' && payment.voidedAt === null)) {
    throw conflict('La caution a déjà été rendue : annule d’abord cette restitution pour revoir le décompte.');
  }

  const seen = new Set<string>();
  for (const charge of action.charges) {
    const key = `${charge.kind}:${charge.itemId ?? ''}`;
    if (seen.has(key)) throw invalid('charges', 'Une même retenue est présente deux fois.');
    seen.add(key);
    if (charge.kind === 'LATE_PENALTY') {
      if (charge.itemId) throw invalid('charges', 'La pénalité de retard concerne la réservation, pas une robe.');
      continue;
    }
    const item = row.items.find((entry) => entry.id === charge.itemId);
    if (!item) throw invalid('charges', 'Une retenue doit désigner une robe de la réservation.');
    const outcome = findInspection(item, 'RETURN')?.outcome;
    const expected: Record<Exclude<ChargeKind, 'LATE_PENALTY'>, string> = { CLEANING_WITHHELD: 'DIRTY', DAMAGE_WITHHELD: 'DAMAGE', LOSS_COMPENSATION: 'LOSS' };
    if (outcome !== expected[charge.kind]) throw invalid('charges', `« ${item.nameSnapshot} » n’a pas été contrôlée « ${INSPECTION_LABEL_FOR[charge.kind]} » : modifie d’abord le contrôle.`);
  }

  // Le décompte REMPLACE le précédent : les anciennes lignes sont annulées avec un motif, jamais supprimées (RM-24).
  await tx.reservationPayment.updateMany({
    where: { reservationId: row.id, voidedAt: null, kind: { in: [...CHARGE_KINDS] } },
    data: { voidedAt: ctx.now, voidReason: 'Décompte du retour recalculé.' },
  });
  const positive = action.charges.filter((charge) => charge.amount > 0);
  if (positive.length > 0) {
    await tx.reservationPayment.createMany({
      data: positive.map((charge) => ({
        reservationId: row.id,
        kind: charge.kind,
        method: 'OTHER' as const,
        amount: charge.amount,
        note: charge.itemId ? `${row.items.find((entry) => entry.id === charge.itemId)?.nameSnapshot ?? 'Robe'} : ${charge.note}` : charge.note,
        recordedById: ctx.actorId,
        receivedAt: ctx.now,
      })),
    });
  }
  await tx.reservation.update({ where: { id: row.id }, data: { settlementValidatedAt: ctx.now } });
  await recordAudit(tx, 'reservation.settle', ctx.actorId, {
    reference: row.reference,
    charges: positive.map((charge) => ({ kind: charge.kind, amount: charge.amount, note: charge.note })),
    total: positive.reduce((sum, charge) => sum + charge.amount, 0),
  });
}

const INSPECTION_LABEL_FOR: Record<Exclude<ChargeKind, 'LATE_PENALTY'>, string> = { CLEANING_WITHHELD: 'rendue sale', DAMAGE_WITHHELD: 'avec dégâts', LOSS_COMPENSATION: 'perdue ou irréparable' };

async function doExtendHold(tx: Tx, row: Row, action: ActionOf<'extend-hold'>, ctx: Ctx): Promise<void> {
  if (!canExtendHold(row.status)) throw conflict('Seule une demande non confirmée peut voir son blocage prolongé.');
  const from = Math.max(row.holdUntil?.getTime() ?? 0, ctx.now.getTime());
  const holdUntil = new Date(from + action.hours * HOUR_MS);
  await tx.reservation.update({ where: { id: row.id }, data: { holdUntil } });
  await pushHistory(tx, row.id, 'REQUESTED', 'REQUESTED', ctx, `Blocage prolongé de ${action.hours} h.`);
  await recordAudit(tx, 'reservation.extend-hold', ctx.actorId, { reference: row.reference, hours: action.hours, holdUntil: holdUntil.toISOString() });
}

async function doIssueContract(tx: Tx, row: Row, ctx: Ctx): Promise<void> {
  if (row.contractSignedAt) throw conflict('Le contrat est déjà signé : il ne se réémet plus.');
  if (row.status === 'EXPIRED' || row.status === 'CANCELLED') throw conflict('Pas de contrat pour une réservation expirée ou annulée.');
  const data = contractFromRow(row, ctx.settings, ctx.now);
  await tx.reservation.update({ where: { id: row.id }, data: { contractData: data as unknown as Prisma.InputJsonObject, contractIssuedAt: ctx.now } });
  await recordAudit(tx, 'reservation.contract', ctx.actorId, { reference: row.reference, issuedAt: ctx.now.toISOString() });
}

export interface ActionResult {
  reference: string;
  status: Row['status'];
  paymentStatus: Row['paymentStatus'];
  depositStatus: Row['depositStatus'];
}

/**
 * Porte unique d'écriture du back-office sur une réservation. `admin` est l'identité renvoyée par la garde d'authentification
 * (l'identifiant n'est écrit dans le journal qu'après vérification en base).
 */
export async function applyReservationAction(id: string, action: ReservationAction, admin: unknown, now: Date = new Date()): Promise<ActionResult> {
  const result = await prisma.$transaction(async (tx) => {
    await lockReservation(tx, id);
    const row = await loadRow(tx, id);
    const ctx: Ctx = { now, actorId: await resolveActor(tx, admin), settings: await loadSettings(tx) };

    switch (action.action) {
      case 'transition':
        await doTransition(tx, row, action, ctx);
        break;
      case 'payment':
        await doPayment(tx, row, action, ctx);
        break;
      case 'void-payment':
        await doVoidPayment(tx, row, action, ctx);
        break;
      case 'adjust':
        await doAdjust(tx, row, action, ctx);
        break;
      case 'checks':
        await doChecks(tx, row, action, ctx);
        break;
      case 'note':
        await tx.reservation.update({ where: { id }, data: { internalNote: action.note ?? null } });
        break;
      case 'cancel':
        await doCancel(tx, row, action, ctx);
        break;
      case 'inspection':
        await doInspection(tx, row, action, ctx);
        break;
      case 'settle':
        await doSettle(tx, row, action, ctx);
        break;
      case 'extend-hold':
        await doExtendHold(tx, row, action, ctx);
        break;
      case 'reissue-contract':
        await doIssueContract(tx, row, ctx);
        break;
    }
    return syncDerived(tx, id, ctx);
  }, TRANSACTION_OPTIONS);

  logInfo('reservation.admin.action', { reference: result.reference, action: action.action, status: result.status });
  return { reference: result.reference, status: result.status, paymentStatus: result.paymentStatus, depositStatus: result.depositStatus };
}

// ---------------------------------------------------------------------------
// Contrat (RM-38)
// ---------------------------------------------------------------------------

function contractFromRow(row: Row, settings: AdminSettings, now: Date): ContractData {
  return buildContractData({
    issuedAt: now,
    reference: row.reference,
    storeName: settings.storeName,
    legalName: settings.legalName,
    storePhone: settings.contactPhone ?? settings.sellerWhatsApp,
    customerName: row.customer.fullName,
    customerPhone: row.customer.phone,
    address: [row.deliveryCommune, ...row.deliveryAddress.split('\n')].filter(Boolean).join(', '),
    pickupAt: row.pickupAt,
    returnAt: row.returnAt,
    slots: rentalSlots(row.pickupAt, row.returnAt),
    lines: row.items,
    rentalTotal: row.rentalTotal,
    discountAmount: row.discountAmount,
    discountReason: row.discountReason,
    deliveryFee: row.deliveryFee,
    downPayment: row.downPayment,
    depositTotal: row.depositTotal,
    depositDueAt: row.depositDueAt,
    cancelRefundPercent: settings.rental.cancelRefundPercent,
    latePenaltyPercent: settings.rental.latePenaltyPercent,
    depositRefundHours: settings.depositRefundHours,
    idType: row.idType,
  });
}

/**
 * Données du contrat à imprimer : l'instantané FIGÉ à l'émission s'il existe, sinon il est figé maintenant (première génération).
 * Un contrat déjà émis ne change plus tant qu'on ne le réémet pas explicitement (action `reissue-contract`).
 */
export async function getContractForPdf(id: string, admin: unknown, now: Date = new Date()): Promise<ContractData> {
  return prisma.$transaction(async (tx) => {
    await lockReservation(tx, id);
    const row = await loadRow(tx, id);
    const frozen = parseContractData(row.contractData);
    if (frozen && row.contractIssuedAt) return frozen;
    if (row.status === 'EXPIRED' || row.status === 'CANCELLED') throw conflict('Pas de contrat pour une réservation expirée ou annulée.');
    const ctx: Ctx = { now, actorId: await resolveActor(tx, admin), settings: await loadSettings(tx) };
    const data = contractFromRow(row, ctx.settings, now);
    await tx.reservation.update({ where: { id }, data: { contractData: data as unknown as Prisma.InputJsonObject, contractIssuedAt: now } });
    await recordAudit(tx, 'reservation.contract', ctx.actorId, { reference: row.reference, issuedAt: now.toISOString() });
    return data;
  }, TRANSACTION_OPTIONS);
}

// ---------------------------------------------------------------------------
// Lectures : liste et fiche
// ---------------------------------------------------------------------------

export interface ReservationListParams {
  filter?: ReservationFilterKey | undefined;
  query?: string | undefined;
  page?: number | undefined;
}

export async function listAdminReservations(params: ReservationListParams, now: Date = new Date()): Promise<{ rows: ReservationRowView[]; total: number; page: number; pages: number }> {
  const query = params.query?.trim().slice(0, 80) ?? '';
  const digits = query.replace(/\D/g, '');
  const where: Prisma.ReservationWhereInput = {
    trashedAt: null,
    ...(params.filter ? { status: { in: [...RESERVATION_FILTERS[params.filter]] } } : {}),
    ...(query
      ? {
          OR: [
            { reference: { contains: query.toUpperCase() } },
            { customer: { fullName: { contains: query, mode: 'insensitive' as const } } },
            ...(digits.length >= 3 ? [{ customer: { phone: { contains: digits } } }] : []),
            { items: { some: { nameSnapshot: { contains: query, mode: 'insensitive' as const } } } },
          ],
        }
      : {}),
  };
  const requestedPage = Math.max(1, Math.floor(params.page ?? 1));
  const total = await prisma.reservation.count({ where });
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  const orderBy: Prisma.ReservationOrderByWithRelationInput[] = params.filter && params.filter !== 'terminees' ? [{ pickupAt: 'asc' }] : [{ createdAt: 'desc' }];
  const rows = await prisma.reservation.findMany({
    where,
    orderBy,
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    select: {
      id: true,
      reference: true,
      status: true,
      paymentStatus: true,
      depositStatus: true,
      pickupAt: true,
      returnAt: true,
      rentalTotal: true,
      holdUntil: true,
      createdAt: true,
      customer: { select: { fullName: true, phone: true } },
      items: { orderBy: { id: 'asc' }, select: { nameSnapshot: true, sizeSnapshot: true } },
    },
  });
  return {
    rows: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      paymentStatus: row.paymentStatus,
      depositStatus: row.depositStatus,
      customerName: row.customer.fullName,
      customerPhone: row.customer.phone,
      dresses: row.items.map((item) => `${item.nameSnapshot}${item.sizeSnapshot ? ` (${item.sizeSnapshot})` : ''}`).join(', '),
      pickupAt: row.pickupAt.toISOString(),
      returnAt: row.returnAt.toISOString(),
      rentalTotal: row.rentalTotal,
      holdUntil: row.holdUntil ? row.holdUntil.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      late: isReturnLate(row.status, row.returnAt, now),
    })),
    total,
    page,
    pages,
  };
}

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

export async function getAdminReservation(id: string, now: Date = new Date()): Promise<ReservationDetailView | null> {
  const row = await prisma.reservation.findUnique({ where: { id }, select: LOAD_SELECT });
  if (!row) return null;
  const settings = await loadSettings(prisma);
  const zones = await prisma.deliveryZone.findMany({ where: { isActive: true, fee: { not: null } }, orderBy: [{ position: 'asc' }, { name: 'asc' }], take: 50, select: { name: true, fee: true } });

  const summary = summarize(row);
  const lifecycle = lifecycleReservation(row);
  const { neighborhood, address } = splitDeliveryAddress(row.deliveryAddress);
  const commune = row.deliveryCommune ?? null;
  const gps = parseDeliveryPosition(row.deliveryLatitude, row.deliveryLongitude);
  const slots = rentalSlots(row.pickupAt, row.returnAt);

  const cancelProposal = canCancel(row.status)
    ? proposeCancellation({
        lines: row.items.map((item) => ({ kind: item.kind, rentalAmount: item.rentalAmount })),
        discountAmount: row.discountAmount,
        downPaymentReceived: summary.downPaymentReceived,
        balanceReceived: summary.balanceReceived,
        rentalRefunded: summary.rentalRefunded,
        depositRefundable: summary.depositRefundable,
        refundPercent: settings.rental.cancelRefundPercent,
      })
    : null;

  let settlement: ReservationDetailView['settlement'] = null;
  if (row.status === 'RETURNED' && row.returnedAt) {
    const proposal = proposeSettlement({
      plannedReturnAt: row.returnAt,
      returnedAt: row.returnedAt,
      depositTotal: row.depositTotal,
      latePercent: settings.rental.latePenaltyPercent,
      discountAmount: row.discountAmount,
      items: settlementItems(row),
    });
    settlement = {
      lateDays: proposal.late.days,
      latePerDay: proposal.late.perDay,
      latePercent: settings.rental.latePenaltyPercent,
      charges: proposal.charges.map((charge) => ({ kind: charge.kind, itemId: charge.itemId, itemName: row.items.find((item) => item.id === charge.itemId)?.nameSnapshot ?? null, amount: charge.amount, note: charge.note })),
      missing: proposal.missing,
      validated: row.settlementValidatedAt !== null,
      returnedAt: row.returnedAt.toISOString(),
      plannedReturnAt: row.returnAt.toISOString(),
      refundDueAt: iso(row.depositRefundDueAt),
      refundOverdue: isRefundOverdue(row.depositRefundDueAt, summary.depositRefundable, now),
    };
  }

  const messageContext: MessageContext = {
    storeName: settings.storeName,
    customerName: row.customer.fullName,
    customerPhone: row.customer.phone,
    reference: row.reference,
    lines: row.items.map((item) => ({ name: item.nameSnapshot, reference: item.referenceSnapshot, size: item.sizeSnapshot })),
    pickupAt: row.pickupAt,
    returnAt: row.returnAt,
    address: [commune, neighborhood, address].filter(Boolean).join(', '),
    downPayment: row.downPayment,
    rentalOutstanding: summary.rentalOutstanding,
    depositTotal: row.depositTotal,
    depositOutstanding: summary.depositOutstanding,
    depositDueAt: row.depositDueAt,
    holdUntil: row.status === 'REQUESTED' ? row.holdUntil : null,
    paymentNumbers: parsePaymentNumbers(settings.paymentNumbers),
    latePercent: settings.rental.latePenaltyPercent,
    latePerDay: percentOf(row.depositTotal, settings.rental.latePenaltyPercent),
    refunded: summary.depositRefunded,
    withheld: row.payments
      .filter((payment) => payment.voidedAt === null && isCharge(payment.kind))
      .map((payment) => ({ label: PAYMENT_KIND_LABELS[payment.kind], amount: payment.amount, note: payment.note })),
  };

  const frozen = parseContractData(row.contractData);
  const stale = frozen ? contractIsStale(frozen, contractFromRow(row, settings, now)) : false;

  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    mode: row.mode,
    occasion: row.occasion,
    pickupAt: row.pickupAt.toISOString(),
    returnAt: row.returnAt.toISOString(),
    slots,
    commune,
    neighborhood,
    address,
    deliveryPosition: gps.ok ? gps.position : null,
    holdUntil: iso(row.holdUntil),
    depositDueAt: iso(row.depositDueAt),
    customer: { id: row.customer.id, fullName: row.customer.fullName, phone: row.customer.phone, email: row.customer.email, anonymized: row.customer.anonymizedAt !== null },
    customerNote: row.customerNote,
    internalNote: row.internalNote,
    cancelReason: row.cancelReason,
    items: row.items.map((item) => {
      const departure = findInspection(item, 'DEPARTURE');
      const returned = findInspection(item, 'RETURN');
      const view = (inspection: NonNullable<typeof departure>) => ({
        id: inspection.id,
        stage: inspection.stage,
        photos: inspection.photos,
        outcome: inspection.outcome,
        damageAmount: inspection.damageAmount,
        cleaningAmount: inspection.cleaningAmount,
        notes: inspection.notes,
        inspectedAt: inspection.inspectedAt.toISOString(),
      });
      return {
        id: item.id,
        name: item.nameSnapshot,
        reference: item.referenceSnapshot,
        size: item.sizeSnapshot,
        kind: item.kind,
        rentalAmount: item.rentalAmount,
        depositAmount: item.depositAmount,
        replacementValue: item.replacementValueSnapshot,
        hasVariant: item.variantId !== null,
        departure: departure ? view(departure) : null,
        returned: returned ? view(returned) : null,
      };
    }),
    amounts: { rentalTotal: row.rentalTotal, discountAmount: row.discountAmount, discountReason: row.discountReason, deliveryFee: row.deliveryFee, downPayment: row.downPayment, depositTotal: row.depositTotal },
    ledger: {
      rentalNet: summary.rentalNet,
      rentalDue: summary.rentalDue,
      deliveryFeeKnown: summary.deliveryFeeKnown,
      downPaymentReceived: summary.downPaymentReceived,
      rentalReceived: summary.rentalReceived,
      rentalRefunded: summary.rentalRefunded,
      rentalOutstanding: summary.rentalOutstanding,
      downPaymentOutstanding: summary.downPaymentOutstanding,
      depositReceived: summary.depositReceived,
      depositRefunded: summary.depositRefunded,
      depositOutstanding: summary.depositOutstanding,
      chargesTotal: summary.chargesTotal,
      chargesFromDeposit: summary.chargesFromDeposit,
      extraPaid: summary.extraPaid,
      owedByCustomer: summary.owedByCustomer,
      depositRefundable: summary.depositRefundable,
      paymentStatus: summary.paymentStatus,
      depositStatus: summary.depositStatus,
    },
    payments: row.payments.map((payment) => ({
      id: payment.id,
      kind: payment.kind,
      method: payment.method,
      amount: payment.amount,
      receivedAt: payment.receivedAt.toISOString(),
      providerRef: payment.providerRef,
      note: payment.note,
      voided: payment.voidedAt !== null,
      voidReason: payment.voidReason,
      isCharge: isCharge(payment.kind),
    })),
    transitions: transitionsFor(lifecycle, summary, row.depositTotal),
    deliveryChecklist: deliveryChecklist(lifecycle, summary, row.depositTotal),
    closeChecklist: closeChecklist(lifecycle, summary),
    canCancel: canCancel(row.status),
    canExtendHold: canExtendHold(row.status),
    cancelProposal: cancelProposal ? { ...cancelProposal, refundPercent: settings.rental.cancelRefundPercent } : null,
    settlement,
    checks: { idChecked: row.idChecked, idType: row.idType, contractSigned: row.contractSignedAt !== null },
    contract: { issued: row.contractIssuedAt !== null, issuedAt: iso(row.contractIssuedAt), signedAt: iso(row.contractSignedAt), stale },
    messages: messagesFor(row.status).map((key) => ({ key, label: MESSAGE_LABELS[key], text: buildMessage(key, messageContext), url: messageLink(key, messageContext) })),
    history: row.history.map((entry) => ({ fromStatus: entry.fromStatus, toStatus: entry.toStatus, note: entry.note, createdAt: entry.createdAt.toISOString() })),
    lateDays: isReturnLate(row.status, row.returnAt, now) ? Math.ceil((now.getTime() - row.returnAt.getTime()) / DAY_MS) : 0,
    deliveryZones: zones.flatMap((zone) => (zone.fee === null ? [] : [{ name: zone.name, fee: zone.fee }])),
    hasPaymentNumbers: parsePaymentNumbers(settings.paymentNumbers).length > 0,
  };
}

// Libellés utilisés par l'écran : exposés ici pour qu'un seul module connaisse les textes des modes de paiement.
export { PAYMENT_METHOD_LABELS, MIN_INSPECTION_PHOTOS };

// ---------------------------------------------------------------------------
// Paiement en ligne (SasPay) : lecture et écriture faites par le SYSTÈME (aucun compte admin)
// ---------------------------------------------------------------------------

export interface PaymentSnapshot {
  id: string;
  reference: string;
  status: Row['status'];
  holdUntil: Date | null;
  /** Acompte restant à recevoir, tel que le registre le calcule. */
  downPaymentOutstanding: number;
  /** Total des paiements EN LIGNE enregistrés (hors annulés). */
  onlineReceived: number;
  customer: { fullName: string; phone: string; email: string | null };
}

/** Ce qu'il faut savoir d'une réservation pour lui proposer (ou non) de payer son acompte en ligne. */
export async function findReservationForPayment(reference: string): Promise<PaymentSnapshot | null> {
  const row = await prisma.reservation.findUnique({ where: { reference }, select: LOAD_SELECT });
  if (!row) return null;
  const summary = summarize(row);
  const onlineReceived = row.payments.filter((payment) => payment.method === 'SASPAY' && payment.voidedAt === null && payment.kind !== 'REFUND').reduce((sum, payment) => sum + payment.amount, 0);
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    holdUntil: row.holdUntil,
    downPaymentOutstanding: summary.downPaymentOutstanding,
    onlineReceived,
    customer: { fullName: row.customer.fullName, phone: row.customer.phone, email: row.customer.email },
  };
}

export type OnlineDownPaymentResult = { ok: true; reference: string; status: Row['status'] } | { ok: false; reason: string };

/**
 * Enregistre un acompte payé EN LIGNE, dans la transaction de l'appelant : même verrou de ligne, mêmes vérifications (`checkManualPayment`),
 * même recalcul et même confirmation automatique que la saisie de Leno'o. Si le registre refuse (demande expirée ou annulée, acompte déjà
 * reçu, montant trop élevé), RIEN n'est écrit et la raison est renvoyée : l'argent reste « à vérifier », jamais enregistré au hasard.
 */
export async function recordOnlineDownPaymentTx(tx: Tx, input: { reservationId: string; amount: number; providerRef: string; note: string; now: Date }): Promise<OnlineDownPaymentResult> {
  await lockReservation(tx, input.reservationId);
  const row = await loadRow(tx, input.reservationId);
  const ctx: Ctx = { now: input.now, actorId: null, settings: await loadSettings(tx) };

  const check = checkManualPayment(ledgerReservation(row), summarize(row), 'DOWN_PAYMENT', input.amount);
  if (!check.ok) return { ok: false, reason: check.message };

  const payment = await tx.reservationPayment.create({
    data: { reservationId: row.id, kind: 'DOWN_PAYMENT', method: 'SASPAY', amount: input.amount, receivedAt: input.now, providerRef: input.providerRef, note: input.note, recordedById: null },
    select: { id: true },
  });
  await recordAudit(tx, 'reservation.online-payment', null, { reference: row.reference, amount: input.amount, providerRef: input.providerRef });
  // Lot C : alerte « acompte reçu en ligne » à Leno'o (une saisie de sa part ne lui écrit pas). La confirmation à la cliente part de syncDerived.
  await queueReservationEmails(
    tx,
    [{ type: 'RESERVATION_DOWN_PAYMENT_SELLER', reservationId: row.id, reference: row.reference, toEmail: sellerRecipient(ctx.settings.notificationEmail), discriminator: payment.id }],
    input.now,
  );
  const after = await syncDerived(tx, row.id, ctx);
  return { ok: true, reference: row.reference, status: after.status };
}
