import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));

const { getTodayView } = await import('@/server/services/today.service');
const { getPaymentNumbers, updatePaymentNumbers } = await import('@/server/services/payment-numbers.service');

const NOW = new Date('2027-03-15T14:00:00Z');
const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  reference: `LOC-${id}`,
  pickupAt: new Date('2027-03-15T10:00:00Z'),
  returnAt: new Date('2027-03-14T10:00:00Z'),
  holdUntil: null,
  depositDueAt: null,
  depositRefundDueAt: null,
  customer: { fullName: 'Awa Koné' },
  items: [{ nameSnapshot: 'Robe Émeraude', sizeSnapshot: '38' }],
  ...extra,
});

describe('écran « Aujourd’hui »', () => {
  it('classe les réservations par sujet, compte tout et calcule le chiffre d’affaires du mois hors caution', async () => {
    const findMany = vi.fn(async (args: { where: Record<string, unknown> }) => {
      const where = args.where;
      if (where.status === 'PICKED_UP' && 'returnAt' in where && (where.returnAt as Record<string, unknown>).lt) return [row('LATE')];
      if (where.status === 'REQUESTED') return [row('REQ', { holdUntil: new Date('2027-03-16T10:00:00Z') })];
      if ('payments' in where) {
        return [
          {
            payments: [
              { kind: 'DOWN_PAYMENT', amount: 12_500, receivedAt: new Date('2027-03-03T10:00:00Z'), voidedAt: null },
              { kind: 'DEPOSIT_RECEIVED', amount: 40_000, receivedAt: new Date('2027-03-04T10:00:00Z'), voidedAt: null },
              { kind: 'LATE_PENALTY', amount: 4_000, receivedAt: new Date('2027-03-14T10:00:00Z'), voidedAt: null },
              { kind: 'DEPOSIT_REFUNDED', amount: 36_000, receivedAt: new Date('2027-03-14T11:00:00Z'), voidedAt: null },
              { kind: 'BALANCE', amount: 9_999, receivedAt: new Date('2027-03-05T10:00:00Z'), voidedAt: new Date('2027-03-06T10:00:00Z') },
            ],
          },
        ];
      }
      return [];
    });
    const count = vi.fn(async (args: { where: Record<string, unknown> }) => (args.where.status === 'REQUESTED' ? 3 : args.where.status === 'PICKED_UP' && 'returnAt' in args.where && (args.where.returnAt as Record<string, unknown>).lt ? 1 : 0));
    holder.prisma = { reservation: { findMany, count }, creationOrder: { findMany: vi.fn(async () => []), count: vi.fn(async () => 0) } };

    const view = await getTodayView(NOW);
    expect(view.requests.count).toBe(3);
    expect(view.requests.items[0]).toMatchObject({ reference: 'LOC-REQ', customerName: 'Awa Koné', dresses: 'Robe Émeraude (38)' });
    expect(view.lateReturns).toMatchObject({ count: 1 });
    expect(view.lateReturns.items[0]?.detail).toBe('retour dépassé');
    expect(view.refunds.count).toBe(0);
    expect(view.monthRevenue).toBe(12_500 + 4_000); // acompte + pénalité retenue sur la caution ; ni la caution, ni sa restitution, ni la ligne annulée
  });
});

describe('numéros de paiement', () => {
  beforeEach(() => {
    holder.prisma = null;
  });
  it('lit les numéros enregistrés, ignore ce qui n’en est pas un', async () => {
    holder.prisma = { storeSettings: { findUnique: vi.fn(async () => ({ paymentNumbers: { wave: '+2250153505327', orange: 'abc', moov: '0709062550' } })) } };
    expect(await getPaymentNumbers()).toEqual({ wave: '+2250153505327', orange: '', mtn: '', moov: '0709062550' });
  });
  function dbFor(exists = true) {
    const tx = {
      storeSettings: { findUnique: vi.fn(async () => (exists ? { id: 'singleton' } : null)), update: vi.fn(async () => ({})) },
      adminUser: { findUnique: vi.fn(async () => ({ id: 'admin-1' })) },
      adminAuditLog: { create: vi.fn(async () => ({})) },
    };
    holder.prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
    return tx;
  }
  it('enregistre les numéros renseignés et journalise les opérateurs, pas les numéros', async () => {
    const tx = dbFor();
    await updatePaymentNumbers({ wave: '+2250153505327', orange: '' }, { id: 'admin-1' });
    expect(tx.storeSettings.update).toHaveBeenCalledWith({ where: { id: 'singleton' }, data: { paymentNumbers: { wave: '+2250153505327' } } });
    const audit = (tx.adminAuditLog.create.mock.calls[0] as unknown as [{ data: { details: unknown } }])[0].data;
    expect(JSON.stringify(audit.details)).not.toContain('2250153505327');
  });
  it('aucun numéro : la valeur est vidée (null en base)', async () => {
    const tx = dbFor();
    await updatePaymentNumbers({}, null);
    expect(tx.storeSettings.update).toHaveBeenCalledWith({ where: { id: 'singleton' }, data: { paymentNumbers: Prisma.DbNull } });
  });
  it('réglages absents : message clair plutôt qu’une erreur obscure', async () => {
    dbFor(false);
    await expect(updatePaymentNumbers({ wave: '+2250153505327' }, null)).rejects.toMatchObject({ status: 503 });
  });
});
