import { Prisma } from '@prisma/client';
import { ADMIN_PAGE_SIZE } from '@/lib/constants/reservation-admin';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import {
  CREATION_STATUS_LABELS,
  advanceFor,
  canCancelCreation,
  checkCreationPayment,
  creationTransitions,
  statusAfterPayment,
  statusAfterVoid,
  summarizeCreation,
  type CreationFigures,
  type CreationLine,
  type CreationStatusValue,
} from '@/lib/rental/desk/creation';
import type { CreationDetailView, CreationRowView } from '@/lib/rental/desk/views';
import { HOUR_MS, DAY_MS, DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';
import { parseDay } from '@/lib/rental/request';
import type { CreationAction, CreationInput } from '@/lib/validation/creation.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { logInfo } from '@/server/logger';
import { generateCreationReference } from '@/server/services/order-reference';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';

// Commandes de création (CDC RM-47, RM-52, RM-53, D-37, D-40) : la robe est confectionnée pour la cliente, sans calendrier ni caution.
//   Demandée → Avance reçue (50 %, automatique) → En confection → Vidéo envoyée → Solde reçu (automatique) → Livrée → Clôturée
// Mêmes principes que les réservations : une seule porte d'écriture, verrou de ligne, règles revérifiées côté serveur, lignes de paiement
// annulées avec un motif (jamais supprimées), journal d'audit. Aucune pénalité ni règle d'annulation n'est inventée : la cliente n'a rien décidé.

type Tx = Prisma.TransactionClient;

const SELECT = {
  id: true,
  reference: true,
  status: true,
  customerId: true,
  title: true,
  modelName: true,
  details: true,
  totalAmount: true,
  advanceAmount: true,
  shipping: true,
  deliveryAddress: true,
  promisedAt: true,
  videoSentAt: true,
  deliveredAt: true,
  cancelReason: true,
  internalNote: true,
  createdAt: true,
  customer: { select: { fullName: true, phone: true, email: true } },
  payments: { orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }], select: { id: true, kind: true, method: true, amount: true, receivedAt: true, providerRef: true, note: true, voidedAt: true, voidReason: true } },
  history: { orderBy: { createdAt: 'desc' }, take: 50, select: { fromStatus: true, toStatus: true, note: true, createdAt: true } },
} satisfies Prisma.CreationOrderSelect;
type Row = Prisma.CreationOrderGetPayload<{ select: typeof SELECT }>;

const notFound = (): HttpError => new HttpError(404, 'NOT_FOUND', 'Commande de création introuvable.');
const conflict = (message: string): HttpError => new HttpError(409, 'CONFLICT', message);
const invalid = (field: string, message: string): HttpError => new HttpError(422, 'VALIDATION_ERROR', message, { fields: { [field]: [message] } });

const figures = (row: Row): CreationFigures => ({ status: row.status, totalAmount: row.totalAmount, advanceAmount: row.advanceAmount });
const lines = (row: Row): CreationLine[] => row.payments.map((payment) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null }));

async function loadRow(tx: Tx, id: string): Promise<Row> {
  const row = await tx.creationOrder.findUnique({ where: { id }, select: SELECT });
  if (!row) throw notFound();
  return row;
}

async function lockOrder(tx: Tx, id: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "CreationOrder" WHERE "id" = ${id} FOR UPDATE`;
  if (rows.length === 0) throw notFound();
}

async function pushHistory(tx: Tx, orderId: string, from: CreationStatusValue | null, to: CreationStatusValue, actorId: string | null, note: string): Promise<void> {
  await tx.creationStatusHistory.create({ data: { creationOrderId: orderId, fromStatus: from, toStatus: to, actorId, note } });
}

/** Jour saisi pour un paiement : midi ce jour-là, sans dépasser maintenant ; un jour futur est refusé. */
function resolveReceivedAt(day: string | undefined, now: Date): Date {
  if (!day) return now;
  const start = parseDay(day);
  if (!start) throw invalid('receivedOn', 'Date invalide.');
  if (start.getTime() >= Math.floor(now.getTime() / DAY_MS) * DAY_MS + DAY_MS) throw invalid('receivedOn', 'La date de réception ne peut pas être dans le futur.');
  return new Date(Math.min(now.getTime(), start.getTime() + 12 * HOUR_MS));
}

export async function createCreationOrder(input: CreationInput, admin: unknown): Promise<{ id: string; reference: string }> {
  const created = await prisma.$transaction(
    async (tx) => {
      const settings = await tx.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { creationAdvancePercent: true } });
      const percent = settings?.creationAdvancePercent ?? DEFAULT_RENTAL_SETTINGS.creationAdvancePercent;
      const customer = await tx.customer.upsert({
        where: { phone: input.phoneE164 },
        create: { fullName: input.fullName, phone: input.phoneE164, email: input.email ?? null },
        update: { trashedAt: null, fullName: input.fullName, ...(input.email ? { email: input.email } : {}) },
        select: { id: true },
      });
      const promisedAt = input.promisedOn ? parseDay(input.promisedOn) : null;
      const order = await tx.creationOrder.create({
        data: {
          reference: generateCreationReference(),
          customerId: customer.id,
          title: input.title,
          modelName: input.modelName ?? null,
          details: input.details ?? null,
          totalAmount: input.totalAmount,
          // L'avance est figée à la création : un changement de réglage ne modifie pas une commande déjà acceptée.
          advanceAmount: advanceFor(input.totalAmount, percent),
          shipping: input.shipping,
          deliveryAddress: input.deliveryAddress ?? null,
          promisedAt,
        },
        select: { id: true, reference: true },
      });
      const actorId = await resolveActor(tx, admin);
      await pushHistory(tx, order.id, null, 'REQUESTED', actorId, 'Commande enregistrée : avance attendue.');
      await recordAudit(tx, 'creation.create', actorId, { reference: order.reference, totalAmount: input.totalAmount });
      return order;
    },
    { maxWait: 5_000, timeout: 15_000 },
  );
  logInfo('creation.created', { reference: created.reference });
  return created;
}

export async function applyCreationAction(id: string, action: CreationAction, admin: unknown, now: Date = new Date()): Promise<{ reference: string; status: CreationStatusValue }> {
  const result = await prisma.$transaction(
    async (tx) => {
      await lockOrder(tx, id);
      const row = await loadRow(tx, id);
      const actorId = await resolveActor(tx, admin);
      const summary = summarizeCreation(figures(row), lines(row));

      switch (action.action) {
        case 'transition': {
          const found = creationTransitions(figures(row), summary).find((transition) => transition.to === action.to);
          if (!found) throw conflict(`Passage impossible : la commande est « ${CREATION_STATUS_LABELS[row.status]} ».`);
          if (found.blocked.length > 0) throw new HttpError(409, 'CONFLICT', found.blocked[0] as string, { fields: { status: found.blocked } });
          await tx.creationOrder.update({
            where: { id },
            data: { status: action.to, ...(action.to === 'VIDEO_SENT' ? { videoSentAt: now } : {}), ...(action.to === 'DELIVERED' ? { deliveredAt: now } : {}) },
          });
          await pushHistory(tx, id, row.status, action.to, actorId, action.note ?? `${found.label}.`);
          await recordAudit(tx, 'creation.transition', actorId, { reference: row.reference, from: row.status, to: action.to });
          break;
        }
        case 'payment': {
          const check = checkCreationPayment(figures(row), summary, action.kind, action.amount);
          if (!check.ok) throw invalid('amount', check.message);
          await tx.creationPayment.create({
            data: {
              creationOrderId: id,
              kind: action.kind,
              method: action.method,
              amount: action.amount,
              receivedAt: resolveReceivedAt(action.receivedOn, now),
              providerRef: action.providerRef ?? null,
              note: action.note ?? null,
              recordedById: actorId,
            },
          });
          await recordAudit(tx, 'creation.payment', actorId, { reference: row.reference, kind: action.kind, method: action.method, amount: action.amount });
          break;
        }
        case 'void-payment': {
          const payment = row.payments.find((entry) => entry.id === action.paymentId);
          if (!payment) throw new HttpError(404, 'NOT_FOUND', 'Ligne de paiement introuvable.');
          if (payment.voidedAt) throw conflict('Cette ligne est déjà annulée.');
          if (row.status === 'CLOSED') throw conflict('La commande est clôturée : ses paiements ne se modifient plus.');
          await tx.creationPayment.update({ where: { id: payment.id }, data: { voidedAt: now, voidReason: action.reason } });
          await recordAudit(tx, 'creation.payment.void', actorId, { reference: row.reference, paymentId: payment.id, kind: payment.kind, amount: payment.amount, reason: action.reason });
          break;
        }
        case 'cancel': {
          if (!canCancelCreation(row.status)) throw conflict('Cette commande ne peut plus être annulée.');
          await tx.creationOrder.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: now, cancelReason: action.reason } });
          await pushHistory(tx, id, row.status, 'CANCELLED', actorId, `Annulée : ${action.reason}.`);
          await recordAudit(tx, 'creation.cancel', actorId, { reference: row.reference, reason: action.reason });
          break;
        }
        case 'note':
          await tx.creationOrder.update({ where: { id }, data: { internalNote: action.note ?? null } });
          break;
      }

      // Statuts atteints à la réception du paiement (RM-52) ; une avance ou un solde annulé fait revenir en arrière.
      const after = await loadRow(tx, id);
      const afterSummary = summarizeCreation(figures(after), lines(after));
      const next = action.action === 'payment' ? statusAfterPayment(figures(after), afterSummary) : action.action === 'void-payment' ? statusAfterVoid(figures(after), afterSummary) : null;
      if (next) {
        await tx.creationOrder.update({ where: { id }, data: { status: next } });
        await pushHistory(
          tx,
          id,
          after.status,
          next,
          actorId,
          action.action === 'payment' ? (next === 'ADVANCE_RECEIVED' ? 'Avance reçue : commande validée.' : 'Solde reçu : prête à être livrée.') : 'Paiement annulé : la commande revient à l’étape précédente.',
        );
      }
      return loadRow(tx, id);
    },
    { maxWait: 5_000, timeout: 20_000 },
  );
  logInfo('creation.admin.action', { reference: result.reference, action: action.action, status: result.status });
  return { reference: result.reference, status: result.status };
}

// --- Lectures ---

export async function listCreationOrders(params: { page?: number | undefined; open?: boolean | undefined }): Promise<{ rows: CreationRowView[]; total: number; page: number; pages: number }> {
  const where: Prisma.CreationOrderWhereInput = { trashedAt: null, ...(params.open ? { status: { notIn: ['CLOSED', 'CANCELLED'] } } : {}) };
  const total = await prisma.creationOrder.count({ where });
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(params.page ?? 1)), pages);
  const rows = await prisma.creationOrder.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    select: {
      id: true,
      reference: true,
      status: true,
      title: true,
      totalAmount: true,
      promisedAt: true,
      createdAt: true,
      customer: { select: { fullName: true, phone: true } },
      payments: { select: { kind: true, amount: true, voidedAt: true } },
    },
  });
  return {
    rows: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      customerName: row.customer.fullName,
      customerPhone: row.customer.phone,
      title: row.title,
      totalAmount: row.totalAmount,
      received: row.payments.filter((payment) => payment.voidedAt === null && payment.kind !== 'REFUND').reduce((sum, payment) => sum + payment.amount, 0),
      createdAt: row.createdAt.toISOString(),
      promisedAt: row.promisedAt ? row.promisedAt.toISOString() : null,
    })),
    total,
    page,
    pages,
  };
}

export async function getCreationOrder(id: string): Promise<CreationDetailView | null> {
  const row = await prisma.creationOrder.findUnique({ where: { id }, select: SELECT });
  if (!row) return null;
  const summary = summarizeCreation(figures(row), lines(row));
  const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    customer: { fullName: row.customer.fullName, phone: row.customer.phone, email: row.customer.email },
    title: row.title,
    modelName: row.modelName,
    details: row.details,
    shipping: row.shipping,
    deliveryAddress: row.deliveryAddress,
    promisedAt: iso(row.promisedAt),
    totalAmount: row.totalAmount,
    advanceAmount: row.advanceAmount,
    videoSentAt: iso(row.videoSentAt),
    deliveredAt: iso(row.deliveredAt),
    cancelReason: row.cancelReason,
    internalNote: row.internalNote,
    createdAt: row.createdAt.toISOString(),
    summary: {
      received: summary.received,
      advanceReceived: summary.advanceReceived,
      balanceReceived: summary.balanceReceived,
      refunded: summary.refunded,
      outstanding: summary.outstanding,
      advanceOutstanding: summary.advanceOutstanding,
      fullyPaid: summary.fullyPaid,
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
    })),
    transitions: creationTransitions(figures(row), summary),
    canCancel: canCancelCreation(row.status),
    history: row.history.map((entry) => ({ fromStatus: entry.fromStatus, toStatus: entry.toStatus, note: entry.note, createdAt: entry.createdAt.toISOString() })),
  };
}

/** Pourcentage d'avance des commandes de création (réglage, 50 % par défaut) : sert à prévisualiser l'avance dans le formulaire. */
export async function getCreationAdvancePercent(): Promise<number> {
  const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { creationAdvancePercent: true } });
  return settings?.creationAdvancePercent ?? DEFAULT_RENTAL_SETTINGS.creationAdvancePercent;
}
