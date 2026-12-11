import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reservationActionSchema, type ReservationActionPayload } from '@/lib/validation/reservation-admin.schema';
import { makeFakeDb, makeWorld, type FakeWorld } from './support/fake-rental-db';

// Lot C : quels e-mails le back-office met en file, dans la MÊME transaction que l'action (base simulée en mémoire).
const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/products.service', () => ({ assertImagesAreOurs: vi.fn() }));
vi.mock('@/server/services/reservations.service', () => ({
  splitDeliveryAddress: (stored: string) => {
    const [neighborhood = '', ...rest] = stored.split('\n');
    return { neighborhood, address: rest.join('\n') };
  },
}));

const { applyReservationAction, recordOnlineDownPaymentTx } = await import('@/server/services/reservations-admin.service');

const NOW = new Date('2027-02-02T09:00:00Z');
let world: FakeWorld;
let db: ReturnType<typeof makeFakeDb>;
const setup = (overrides: Parameters<typeof makeWorld>[0] = {}, email: string | null = 'awa@example.com') => {
  world = makeWorld(overrides);
  (world.reservation.customer as { email: string | null }).email = email;
  world.settings.notificationEmail = 'lenoo@example.com';
  db = makeFakeDb(world);
  holder.prisma = db.prisma;
};
const act = (payload: ReservationActionPayload) => applyReservationAction('res_1', reservationActionSchema.parse(payload), { id: 'admin-1' }, NOW);
const types = () => world.emails.map((email) => email.type);
const line = (kind: string, amount: number) => ({ id: `seed_${world.payments.length + 1}`, kind, amount, method: 'WAVE', voidedAt: null, voidReason: null, receivedAt: new Date('2027-02-01T12:00:00Z') });

beforeEach(() => setup());

describe('e-mails mis en file par le back-office', () => {
  it('l’acompte saisi confirme la réservation : « confirmée » à la cliente, pas d’alerte à Leno’o (c’est elle qui a saisi)', async () => {
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 12_500 });
    expect(world.reservation.status).toBe('CONFIRMED');
    expect(types()).toEqual(['RESERVATION_CONFIRMED_CUSTOMER']);
    expect(world.emails[0]).toMatchObject({ toEmail: 'awa@example.com', reservationId: 'res_1' });
  });
  it('sans adresse sur la fiche cliente, rien n’est mis en file et la réservation suit son cours', async () => {
    setup({}, null);
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 12_500 });
    expect(world.reservation.status).toBe('CONFIRMED');
    expect(world.emails).toEqual([]);
  });
  it('la clôture met en file le remerciement', async () => {
    setup({
      reservation: { status: 'RETURNED', holdUntil: null, returnedAt: new Date('2027-03-14T16:00:00Z'), depositRefundDueAt: new Date('2027-03-15T16:00:00Z') },
      items: [{ inspections: [{ id: 'ri', stage: 'RETURN', photos: ['a', 'b'], outcome: 'GOOD', damageAmount: null, cleaningAmount: null, notes: null, inspectedAt: NOW }] }],
    });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000));
    await act({ action: 'settle', charges: [] });
    await act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 40_000 });
    await act({ action: 'transition', to: 'CLOSED' });
    expect(types()).toEqual(['RESERVATION_THANKS_CUSTOMER']);
  });
  it('acompte payé en ligne : alerte à Leno’o (rattachée au paiement) et confirmation à la cliente, chacune une seule fois', async () => {
    const result = await recordOnlineDownPaymentTx(db.prisma as never, { reservationId: 'res_1', amount: 12_500, providerRef: 'sp_1', note: 'SasPay', now: NOW });
    expect(result).toMatchObject({ ok: true });
    expect(types().sort()).toEqual(['RESERVATION_CONFIRMED_CUSTOMER', 'RESERVATION_DOWN_PAYMENT_SELLER']);
    const alert = world.emails.find((email) => email.type === 'RESERVATION_DOWN_PAYMENT_SELLER')!;
    const payment = world.payments.find((entry) => entry.providerRef === 'sp_1')!;
    expect(alert).toMatchObject({ toEmail: 'lenoo@example.com', dedupeKey: `${world.reservation.reference}:RESERVATION_DOWN_PAYMENT_SELLER:${payment.id}` });
  });
});
