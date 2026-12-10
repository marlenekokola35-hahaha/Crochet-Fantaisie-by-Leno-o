import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/reservations.service', () => ({
  releaseExpiredHolds: vi.fn(async () => undefined),
  isExclusionViolation: (error: unknown) => typeof error === 'object' && error !== null && (error as { code?: string }).code === 'EXCLUSION',
}));

const { createBlock, releaseBlock, getPlanningView } = await import('@/server/services/blocks.service');

const NOW = new Date('2027-02-10T09:00:00Z');
const input = (patch: Record<string, unknown> = {}) => ({ variantId: 'var_1', startDay: '2027-02-20', endDay: '2027-02-22', reason: 'MAINTENANCE' as const, note: undefined, ...patch });

function makeDb(options: { variant?: unknown; clash?: unknown; createError?: unknown } = {}) {
  const tx = {
    productVariant: { findFirst: vi.fn(async () => ('variant' in options ? options.variant : { id: 'var_1', size: '38', product: { name: 'Robe Émeraude' } })) },
    occupation: {
      findFirst: vi.fn(async () => options.clash ?? null),
      create: vi.fn(async () => {
        if (options.createError) throw options.createError;
        return { id: 'occ_new' };
      }),
      findUnique: vi.fn(),
      update: vi.fn(async () => ({})),
    },
    adminUser: { findUnique: vi.fn(async () => ({ id: 'admin-1' })) },
    adminAuditLog: { create: vi.fn(async () => ({})) },
  };
  holder.prisma = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
  return tx;
}

beforeEach(() => {
  makeDb();
});

describe('blocage manuel (RM-11)', () => {
  it('bloque du premier au dernier jour INCLUS et journalise', async () => {
    const tx = makeDb();
    const result = await createBlock(input(), { id: 'admin-1' }, NOW);
    expect(result).toEqual({ id: 'occ_new' });
    const data = (tx.occupation.create.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
    expect(data).toMatchObject({ variantId: 'var_1', type: 'BLOCK', reason: 'Entretien' });
    expect((data.startsAt as Date).toISOString()).toBe('2027-02-20T00:00:00.000Z');
    expect((data.blockedUntil as Date).toISOString()).toBe('2027-02-23T00:00:00.000Z');
    expect(tx.adminAuditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'block.create', adminUserId: 'admin-1' }) });
  });
  it('ajoute la précision au motif', async () => {
    const tx = makeDb();
    await createBlock(input({ note: 'ourlet à reprendre' }), null, NOW);
    expect((tx.occupation.create.mock.calls[0] as unknown as [{ data: { reason: string } }])[0].data.reason).toBe('Entretien — ourlet à reprendre');
  });
  it('refuse des dates déjà louées, en nommant la réservation', async () => {
    makeDb({ clash: { type: 'RESERVATION', reservationItem: { reservation: { reference: 'LOC-7K3M9QXP' } } } });
    await expect(createBlock(input(), null, NOW)).rejects.toMatchObject({ status: 409, message: expect.stringContaining('LOC-7K3M9QXP') });
  });
  it('la contrainte d’exclusion de la base a le dernier mot, même sous deux gestes simultanés', async () => {
    makeDb({ createError: { code: 'EXCLUSION' } });
    await expect(createBlock(input(), null, NOW)).rejects.toMatchObject({ status: 409 });
  });
  it('refuse un blocage passé, trop long, inversé, ou sur un exemplaire inconnu', async () => {
    await expect(createBlock(input({ startDay: '2027-02-01', endDay: '2027-02-05' }), null, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(createBlock(input({ startDay: '2027-02-20', endDay: '2027-07-01' }), null, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(createBlock(input({ startDay: '2027-02-22', endDay: '2027-02-20' }), null, NOW)).rejects.toMatchObject({ status: 422 });
    makeDb({ variant: null });
    await expect(createBlock(input(), null, NOW)).rejects.toBeInstanceOf(HttpError);
  });
  it('libère un blocage sans le supprimer ; une réservation ne se libère pas ici', async () => {
    const tx = makeDb();
    tx.occupation.findUnique.mockResolvedValueOnce({ id: 'occ_1', type: 'BLOCK', releasedAt: null, reason: 'Entretien', startsAt: NOW, blockedUntil: NOW });
    await releaseBlock('occ_1', { id: 'admin-1' }, NOW);
    expect(tx.occupation.update).toHaveBeenCalledWith({ where: { id: 'occ_1' }, data: { releasedAt: NOW } });
    tx.occupation.findUnique.mockResolvedValueOnce({ id: 'occ_2', type: 'RESERVATION', releasedAt: null, reason: null, startsAt: NOW, blockedUntil: NOW });
    await expect(releaseBlock('occ_2', null, NOW)).rejects.toMatchObject({ status: 404 });
    tx.occupation.findUnique.mockResolvedValueOnce({ id: 'occ_3', type: 'BLOCK', releasedAt: NOW, reason: null, startsAt: NOW, blockedUntil: NOW });
    tx.occupation.update.mockClear();
    await releaseBlock('occ_3', null, NOW);
    expect(tx.occupation.update).not.toHaveBeenCalled();
  });
});

describe('planning du mois', () => {
  it('assemble lignes, jours (week-ends, aujourd’hui) et occupations', async () => {
    holder.prisma = {
      productVariant: { findMany: vi.fn(async () => [{ id: 'var_1', label: '38', size: '38', isActive: true, product: { name: 'Robe Émeraude', reference: 'R001' } }]) },
      occupation: {
        findMany: vi.fn(async () => [
          { id: 'o1', variantId: 'var_1', startsAt: new Date('2027-02-12T10:00:00Z'), blockedUntil: new Date('2027-02-14T10:00:00Z'), type: 'RESERVATION', reason: null, reservationItem: { reservation: { id: 'r1', reference: 'LOC-AAAAAAAA', status: 'CONFIRMED' } } },
          { id: 'o2', variantId: 'var_1', startsAt: new Date('2027-02-20T00:00:00Z'), blockedUntil: new Date('2027-02-22T00:00:00Z'), type: 'BLOCK', reason: 'Entretien', reservationItem: null },
        ]),
      },
    };
    const view = await getPlanningView(2027, 1, NOW);
    expect(view.month).toBe('2027-02');
    expect(view.label).toMatch(/février 2027/);
    expect(view.previous).toBe('2027-01');
    expect(view.next).toBe('2027-03');
    expect(view.days).toHaveLength(28);
    expect(view.days.find((day) => day.today)?.day).toBe(10);
    expect(view.days[0]).toMatchObject({ day: 1, letter: 'L' }); // 1er février 2027 : lundi
    expect(view.rows[0]?.cells[11]).toMatchObject({ state: 'PARTIAL', type: 'RESERVATION' }); // le 12 : livrée à 10 h
    expect(view.rows[0]?.cells[12]).toMatchObject({ state: 'FULL' });
    expect(view.rows[0]?.cells[19]).toMatchObject({ state: 'FULL', type: 'BLOCK', occupationId: 'o2' });
    expect(view.occupations['o1']).toMatchObject({ reference: 'LOC-AAAAAAAA', reservationId: 'r1' });
    expect(view.variants).toEqual([{ id: 'var_1', label: 'Robe Émeraude — taille 38' }]);
  });
  it('sans exemplaire, aucune ligne et aucune requête d’occupations', async () => {
    const findMany = vi.fn(async () => []);
    holder.prisma = { productVariant: { findMany }, occupation: { findMany: vi.fn() } };
    const view = await getPlanningView(2027, 1, NOW);
    expect(view.rows).toEqual([]);
  });
});
