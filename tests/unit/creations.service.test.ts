import { beforeEach, describe, expect, it, vi } from 'vitest';
import { creationActionSchema, creationInputSchema, type CreationActionPayload } from '@/lib/validation/creation.schema';
import { HttpError } from '@/server/http';

// Commande de création (RM-52, D-40) : parcours rejoué contre une base simulée en mémoire.
const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));

const { applyCreationAction, createCreationOrder, getCreationOrder } = await import('@/server/services/creations.service');

const NOW = new Date('2027-02-02T09:00:00Z');
const ADMIN = { id: 'admin-1' };
type Row = Record<string, unknown>;
let order: Row;
let payments: Row[];
let history: Row[];
let audit: Row[];
let counter = 0;

function setup(patch: Row = {}) {
  counter = 0;
  order = { id: 'cre_1', reference: 'CRE-7K3M9QXP', status: 'REQUESTED', customerId: 'c1', title: 'Robe de mariée', modelName: null, details: null, totalAmount: 60_000, advanceAmount: 30_000, shipping: false, deliveryAddress: null, promisedAt: null, videoSentAt: null, deliveredAt: null, cancelReason: null, internalNote: null, createdAt: NOW, customer: { fullName: 'Awa Koné', phone: '+2250700000000', email: null }, ...patch };
  payments = [];
  history = [];
  audit = [];
  const compose = () => ({ ...order, payments: [...payments], history: [...history].reverse() });
  const tx = {
    $queryRaw: vi.fn(async () => [{ id: 'cre_1' }]),
    creationOrder: {
      findUnique: vi.fn(async () => compose()),
      update: vi.fn(async ({ data }: { data: Row }) => Object.assign(order, data)),
      create: vi.fn(async ({ data }: { data: Row }) => {
        order = { id: 'cre_new', ...data };
        return { id: 'cre_new', reference: data.reference };
      }),
    },
    creationPayment: {
      create: vi.fn(async ({ data }: { data: Row }) => {
        payments.push({ id: `cp_${++counter}`, voidedAt: null, voidReason: null, receivedAt: new Date(), providerRef: null, note: null, ...data });
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Row }) => Object.assign(payments.find((p) => p.id === where.id) as Row, data)),
    },
    creationStatusHistory: { create: vi.fn(async ({ data }: { data: Row }) => history.push({ createdAt: NOW, ...data })) },
    customer: { upsert: vi.fn(async () => ({ id: 'c1' })) },
    storeSettings: { findUnique: vi.fn(async () => ({ creationAdvancePercent: 50 })) },
    adminUser: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (where.id === 'admin-1' ? { id: 'admin-1' } : null)) },
    adminAuditLog: { create: vi.fn(async ({ data }: { data: Row }) => audit.push(data)) },
  };
  holder.prisma = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
}
const act = (payload: CreationActionPayload) => applyCreationAction('cre_1', creationActionSchema.parse(payload), ADMIN, NOW);
const rejection = async (promise: Promise<unknown>): Promise<HttpError> => {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    return error as HttpError;
  }
  throw new Error('La promesse aurait dû être rejetée.');
};

beforeEach(() => setup());

describe('commande de création (RM-52, RM-53, D-40)', () => {
  it('enregistre la commande avec une avance de 50 % figée, sans calendrier ni caution', async () => {
    const input = creationInputSchema.parse({ fullName: 'Awa Koné', phone: '0700000000', title: 'Robe de mariée', totalAmount: 60_000 });
    const created = await createCreationOrder(input, ADMIN);
    expect(created.reference).toMatch(/^CRE-[0-9A-HJKMNP-TV-Z]{8}$/);
    expect(order).toMatchObject({ totalAmount: 60_000, advanceAmount: 30_000, title: 'Robe de mariée' });
    expect(history[0]).toMatchObject({ toStatus: 'REQUESTED' });
    expect(audit[0]).toMatchObject({ action: 'creation.create' });
  });
  it('parcours complet : avance → confection → vidéo → solde → livraison → clôture', async () => {
    await act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 30_000 });
    expect(order.status).toBe('ADVANCE_RECEIVED');
    await act({ action: 'transition', to: 'IN_PRODUCTION' });
    await act({ action: 'transition', to: 'VIDEO_SENT' });
    expect(order.videoSentAt).toEqual(NOW);
    await act({ action: 'payment', kind: 'BALANCE', method: 'ORANGE_MONEY', amount: 30_000 });
    expect(order.status).toBe('BALANCE_RECEIVED');
    await act({ action: 'transition', to: 'DELIVERED' });
    expect(order.deliveredAt).toEqual(NOW);
    await act({ action: 'transition', to: 'CLOSED' });
    expect(order.status).toBe('CLOSED');
    expect(history.map((h) => h.toStatus)).toEqual(['ADVANCE_RECEIVED', 'IN_PRODUCTION', 'VIDEO_SENT', 'BALANCE_RECEIVED', 'DELIVERED', 'CLOSED']);
  });
  it('une avance partielle ne valide pas la commande', async () => {
    await act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 10_000 });
    expect(order.status).toBe('REQUESTED');
  });
  it('refuse le solde avant la vidéo, une avance trop grande et un montant invalide', async () => {
    expect((await rejection(act({ action: 'payment', kind: 'BALANCE', method: 'WAVE', amount: 1_000 }))).status).toBe(422);
    expect((await rejection(act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 70_000 }))).status).toBe(422);
    expect(() => creationActionSchema.parse({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 0 })).toThrow();
    expect(payments).toHaveLength(0);
  });
  it('refuse la livraison tant que le solde n’est pas reçu, et les sauts d’étape', async () => {
    setup({ status: 'IN_PRODUCTION' });
    expect((await rejection(act({ action: 'transition', to: 'DELIVERED' }))).status).toBe(409);
    expect((await rejection(act({ action: 'transition', to: 'CLOSED' }))).status).toBe(409);
  });
  it('annuler l’avance d’une commande validée la ramène à « Demandée »', async () => {
    await act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 30_000 });
    await act({ action: 'void-payment', paymentId: 'cp_1', reason: 'Saisi deux fois' });
    expect(order.status).toBe('REQUESTED');
    expect(payments[0]).toMatchObject({ voidedAt: NOW, voidReason: 'Saisi deux fois' });
  });
  it('annulation : motif obligatoire, impossible une fois livrée', async () => {
    expect(() => creationActionSchema.parse({ action: 'cancel', reason: '' })).toThrow();
    await act({ action: 'cancel', reason: 'La cliente renonce' });
    expect(order).toMatchObject({ status: 'CANCELLED', cancelReason: 'La cliente renonce' });
    setup({ status: 'DELIVERED' });
    expect((await rejection(act({ action: 'cancel', reason: 'Trop tard' }))).status).toBe(409);
  });
  it('un remboursement ne dépasse pas ce qui a été reçu', async () => {
    await act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 30_000 });
    expect((await rejection(act({ action: 'payment', kind: 'REFUND', method: 'WAVE', amount: 30_001 }))).status).toBe(422);
    await act({ action: 'payment', kind: 'REFUND', method: 'WAVE', amount: 10_000 });
    expect((await getCreationOrder('cre_1'))?.summary.refunded).toBe(10_000);
  });
  it('la fiche expose les étapes possibles et le reste à payer', async () => {
    await act({ action: 'payment', kind: 'ADVANCE', method: 'WAVE', amount: 30_000 });
    const view = await getCreationOrder('cre_1');
    expect(view?.summary).toMatchObject({ received: 30_000, outstanding: 30_000, advanceOutstanding: 0 });
    expect(view?.transitions.map((t) => t.to)).toEqual(['IN_PRODUCTION']);
    expect(view?.canCancel).toBe(true);
  });
});
