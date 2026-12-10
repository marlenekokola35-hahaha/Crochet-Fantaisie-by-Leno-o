import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));
const release = vi.hoisted(() => ({ fn: undefined as unknown as ReturnType<typeof vi.fn> }));
vi.mock('@/server/services/reservations.service', () => ({
  releaseExpiredHolds: (...args: unknown[]) => release.fn(...args),
}));

const { expireStaleHolds } = await import('@/server/services/hold-expiry.service');

const NOW = new Date('2027-03-15T14:00:00Z');

/** Base simulée : `counts` donne les résultats successifs de `reservation.count` (avant, puis après la libération). */
function makeDb(counts: number[], released = 0) {
  release.fn = vi.fn(async () => released);
  const count = vi.fn(async () => counts.shift() ?? 0);
  const create = vi.fn(async () => ({}));
  const tx = { reservation: { count }, adminAuditLog: { create }, adminUser: { findUnique: vi.fn() } };
  const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  holder.prisma = prisma;
  return { count, create, prisma, tx };
}

beforeEach(() => {
  release.fn = vi.fn(async () => 0);
});

describe('expiration automatique des demandes (RM-13, RM-57)', () => {
  it('ne cherche que les demandes « Demandée » dont le blocage est échu', async () => {
    const { count } = makeDb([0]);
    await expireStaleHolds(NOW);
    expect(count).toHaveBeenCalledWith({ where: { status: 'REQUESTED', holdUntil: { lte: NOW } } });
  });

  it('sans demande périmée : rien n’est libéré, rien n’est journalisé', async () => {
    const { create } = makeDb([0]);
    const result = await expireStaleHolds(NOW);
    expect(result).toEqual({ found: 0, remaining: 0, released: 0, ranAt: NOW.toISOString() });
    expect(release.fn).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('libère sans filtre de robe et compte ce qui est passé en « Expirée »', async () => {
    const { create } = makeDb([3, 0], 3);
    const result = await expireStaleHolds(NOW);
    expect(release.fn).toHaveBeenCalledTimes(1);
    expect(release.fn.mock.calls[0]?.[1]).toEqual(NOW);
    expect(release.fn.mock.calls[0]?.[2]).toBeUndefined();
    expect(result).toMatchObject({ found: 3, remaining: 0, released: 3 });
    expect(create).toHaveBeenCalledWith({ data: { action: 'hold.expire', adminUserId: null, details: { released: 3 } } });
  });

  it('signale ce qui reste périmé après l’exécution au lieu de le cacher', async () => {
    makeDb([5, 2], 3);
    const result = await expireStaleHolds(NOW);
    expect(result).toMatchObject({ found: 5, remaining: 2, released: 3 });
  });

  it('tout se passe dans une seule transaction', async () => {
    const { prisma } = makeDb([1, 0], 1);
    await expireStaleHolds(NOW);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
