import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EXPORT_MAX_ROWS } from '@/lib/constants/reservation-admin';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));

const { exportReservations } = await import('@/server/services/reservations-export.service');

const NOW = new Date('2027-04-01T08:30:00Z');
const row = (reference: string, extra: Record<string, unknown> = {}) => ({
  reference,
  status: 'CLOSED',
  pickupAt: new Date('2027-03-10T10:00:00Z'),
  returnAt: new Date('2027-03-11T10:00:00Z'),
  rentalTotal: 25_000,
  discountAmount: 0,
  deliveryFee: 1_000,
  downPayment: 12_500,
  depositTotal: 40_000,
  settlementValidatedAt: new Date('2027-03-12T10:00:00Z'),
  customer: { fullName: 'Awa Koné', phone: '+2250700000001' },
  items: [{ nameSnapshot: 'Robe Émeraude', sizeSnapshot: '38' }],
  payments: [{ kind: 'DOWN_PAYMENT', amount: 12_500, voidedAt: null }],
  ...extra,
});

function makeDb(rows: unknown[]) {
  const findMany = vi.fn(async () => rows);
  const create = vi.fn(async () => ({}));
  holder.prisma = {
    reservation: { findMany },
    storeSettings: { findUnique: vi.fn(async () => ({ storeName: 'Crochet Fantaisie by Leno’o' })) },
    adminAuditLog: { create },
    adminUser: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (where.id === 'adm_1' ? { id: 'adm_1' } : null)) },
  };
  return { findMany, create };
}

const request = (patch: Record<string, unknown> = {}) => ({ from: '2027-03-01', to: '2027-03-31', scope: 'active' as const, format: 'xlsx' as const, ...patch });
const owner = { id: 'adm_1', role: 'OWNER' };

beforeEach(() => vi.clearAllMocks());

describe('export des réservations', () => {
  it('cherche les livraisons de la période (dernier jour inclus) et exclut les demandes expirées par défaut', async () => {
    const { findMany } = makeDb([row('LOC-1')]);
    await exportReservations(request(), owner, NOW);
    const args = findMany.mock.calls[0]?.[0] as { where: Record<string, unknown>; take: number };
    expect(args.where).toEqual({ pickupAt: { gte: new Date('2027-03-01T00:00:00Z'), lt: new Date('2027-04-01T00:00:00Z') }, status: { not: 'EXPIRED' } });
    expect(args.take).toBe(EXPORT_MAX_ROWS + 1);
  });

  it('« toutes les réservations » ne filtre pas le statut', async () => {
    const { findMany } = makeDb([]);
    await exportReservations(request({ scope: 'all' }), owner, NOW);
    expect((findMany.mock.calls[0]?.[0] as { where: Record<string, unknown> }).where).toEqual({ pickupAt: { gte: new Date('2027-03-01T00:00:00Z'), lt: new Date('2027-04-01T00:00:00Z') } });
  });

  it('Excel : un classeur (archive ZIP), nom de fichier daté, type de contenu xlsx', async () => {
    makeDb([row('LOC-1'), row('LOC-2')]);
    const file = await exportReservations(request(), owner, NOW);
    expect(Buffer.from(file.bytes).subarray(0, 2).toString()).toBe('PK');
    expect(file).toMatchObject({ filename: 'reservations-2027-03-01_2027-03-31.xlsx', count: 2, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  });

  it('PDF : un document PDF', async () => {
    makeDb([row('LOC-1')]);
    const file = await exportReservations(request({ format: 'pdf' }), owner, NOW);
    expect(Buffer.from(file.bytes).subarray(0, 5).toString()).toBe('%PDF-');
    expect(file).toMatchObject({ filename: 'reservations-2027-03-01_2027-03-31.pdf', contentType: 'application/pdf' });
  });

  it('chaque export est inscrit au journal d’audit (période, format, nombre de lignes), sans noms ni téléphones', async () => {
    const { create } = makeDb([row('LOC-1'), row('LOC-2'), row('LOC-3')]);
    await exportReservations(request({ format: 'pdf', scope: 'all' }), owner, NOW);
    expect(create).toHaveBeenCalledWith({ data: { action: 'export.reservations', adminUserId: 'adm_1', details: { from: '2027-03-01', to: '2027-03-31', scope: 'all', format: 'pdf', count: 3 } } });
  });

  it('refuse (403) une employée : le fichier contient les noms et les téléphones des clientes', async () => {
    const { findMany } = makeDb([row('LOC-1')]);
    await expect(exportReservations(request(), { id: 'adm_1', role: 'STAFF' }, NOW)).rejects.toMatchObject({ status: 403 });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('refuse (422) une période à l’envers, invalide ou trop longue, sans interroger la base', async () => {
    const { findMany } = makeDb([]);
    await expect(exportReservations(request({ from: '2027-03-31', to: '2027-03-01' }), owner, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(exportReservations(request({ from: '2027-02-30' }), owner, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(exportReservations(request({ from: '2020-01-01', to: '2027-03-01' }), owner, NOW)).rejects.toMatchObject({ status: 422 });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('refuse (422) plus de réservations que la limite, sans produire de fichier ni de ligne de journal', async () => {
    const { create } = makeDb(Array.from({ length: EXPORT_MAX_ROWS + 1 }, (_, i) => row(`LOC-${i}`)));
    await expect(exportReservations(request(), owner, NOW)).rejects.toMatchObject({ status: 422, message: expect.stringContaining('période plus courte') });
    expect(create).not.toHaveBeenCalled();
  });

  it('une période sans réservation donne quand même un fichier valide', async () => {
    makeDb([]);
    const file = await exportReservations(request(), owner, NOW);
    expect(file.count).toBe(0);
    expect(file.bytes.length).toBeGreaterThan(100);
  });
});
