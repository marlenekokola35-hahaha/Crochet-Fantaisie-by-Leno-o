import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reservationActionSchema, type ReservationActionPayload } from '@/lib/validation/reservation-admin.schema';
import { HttpError } from '@/server/http';
import { makeFakeDb, makeWorld, type FakeWorld } from './support/fake-rental-db';

// Parcours complets du back-office contre une base simulée en mémoire : on lit ce que le service a RÉELLEMENT écrit (statuts, lignes de
// paiement, occupations, journal). Les statuts de paiement et de caution ne sont jamais saisis : ils sortent des lignes (RM-22).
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

const { applyReservationAction, getAdminReservation, getContractForPdf } = await import('@/server/services/reservations-admin.service');

const NOW = new Date('2027-02-02T09:00:00Z');
const ADMIN = { id: 'admin-1' };
let world: FakeWorld;

const setup = (overrides: Parameters<typeof makeWorld>[0] = {}) => {
  world = makeWorld(overrides);
  holder.prisma = makeFakeDb(world).prisma;
  return world;
};
const act = (payload: ReservationActionPayload, admin: unknown = ADMIN, now: Date = NOW) => applyReservationAction('res_1', reservationActionSchema.parse(payload), admin, now);
const line = (kind: string, amount: number, extra: Record<string, unknown> = {}) => ({ id: `seed_${world.payments.length + 1}`, kind, amount, method: 'WAVE', voidedAt: null, voidReason: null, receivedAt: new Date('2027-02-01T12:00:00Z'), ...extra });
const photo = (name: string) => ({ url: `https://res.cloudinary.com/demo/image/upload/${name}.jpg`, publicId: name, alt: '' });
const rejection = async (promise: Promise<unknown>): Promise<HttpError> => {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    return error as HttpError;
  }
  throw new Error('La promesse aurait dû être rejetée.');
};

beforeEach(() => {
  setup();
});

describe('paiement et confirmation automatique (RM-13, RM-21, RM-22)', () => {
  it('l’acompte reçu confirme la réservation, acquiert les dates et recalcule les statuts', async () => {
    const result = await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 12_500 });
    expect(result.status).toBe('CONFIRMED');
    expect(world.reservation).toMatchObject({ status: 'CONFIRMED', holdUntil: null, paymentStatus: 'DOWN_PAYMENT_RECEIVED', depositStatus: 'EXPECTED' });
    expect(world.history).toContainEqual(expect.objectContaining({ fromStatus: 'REQUESTED', toStatus: 'CONFIRMED' }));
    expect(world.payments[0]).toMatchObject({ kind: 'DOWN_PAYMENT', amount: 12_500, recordedById: 'admin-1' });
    expect(world.audit[0]).toMatchObject({ action: 'reservation.payment', adminUserId: 'admin-1' });
  });
  it('un acompte partiel ne confirme pas : la demande reste bloquée jusqu’à son échéance', async () => {
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 5_000 });
    expect(world.reservation.status).toBe('REQUESTED');
    expect(world.reservation.holdUntil).not.toBeNull();
  });
  it('refuse un montant qui dépasse l’acompte restant, sans rien écrire', async () => {
    const error = await rejection(act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 20_000 }));
    expect(error.status).toBe(422);
    expect(world.payments).toHaveLength(0);
    expect(world.reservation.status).toBe('REQUESTED');
  });
  it('refuse un jour de réception dans le futur', async () => {
    const error = await rejection(act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 5_000, receivedOn: '2027-02-10' }));
    expect(error.status).toBe(422);
  });
  it('une identité inconnue du journal n’empêche pas l’action (la clé étrangère n’est écrite qu’après vérification)', async () => {
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 5_000 }, { id: 'ghost' });
    expect(world.payments[0]?.recordedById).toBeNull();
    expect(world.audit[0]?.adminUserId).toBeNull();
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 1_000 }, null);
    expect(world.payments[1]?.recordedById).toBeNull();
  });
  it('annuler l’acompte d’une réservation confirmée la ramène à « Demandée » avec un nouveau blocage (RM-24)', async () => {
    setup({ reservation: { status: 'CONFIRMED', holdUntil: null, paymentStatus: 'DOWN_PAYMENT_RECEIVED' } });
    world.payments.push(line('DOWN_PAYMENT', 12_500, { id: 'pay_x' }));
    await act({ action: 'void-payment', paymentId: 'pay_x', reason: 'Saisi deux fois' });
    expect(world.payments[0]).toMatchObject({ voidedAt: NOW, voidReason: 'Saisi deux fois' });
    expect(world.reservation.status).toBe('REQUESTED');
    expect((world.reservation.holdUntil as Date).getTime()).toBe(NOW.getTime() + 48 * 3_600_000);
    expect(world.reservation.paymentStatus).toBe('DOWN_PAYMENT_DUE');
  });
  it('une retenue ne s’annule pas ligne par ligne : on revalide le décompte', async () => {
    setup({ reservation: { status: 'RETURNED' } });
    world.payments.push(line('DEPOSIT_RECEIVED', 40_000), line('LATE_PENALTY', 4_000, { id: 'pay_pen' }));
    expect((await rejection(act({ action: 'void-payment', paymentId: 'pay_pen', reason: 'Erreur' }))).status).toBe(409);
  });
  it('un motif est obligatoire pour annuler une ligne', async () => {
    expect(() => reservationActionSchema.parse({ action: 'void-payment', paymentId: 'x', reason: '' })).toThrow();
  });
});

describe('remise de la robe (D-32, D-39, RM-29)', () => {
  const readyAndPaid = () => {
    setup({ reservation: { status: 'READY', holdUntil: null } });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000));
  };

  it('refuse la livraison tant que la pièce, le contrat et les photos ne sont pas là, en disant pourquoi', async () => {
    readyAndPaid();
    const error = await rejection(act({ action: 'transition', to: 'PICKED_UP' }));
    expect(error.status).toBe(409);
    expect(world.reservation.status).toBe('READY');
  });
  it('refuse la livraison sans caution reçue, même avec tout le reste', async () => {
    setup({ reservation: { status: 'READY', idChecked: true, contractSignedAt: NOW, holdUntil: null }, items: [{ inspections: [{ id: 'i1', stage: 'DEPARTURE', photos: ['a', 'b'], outcome: 'GOOD' }] }] });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000));
    const error = await rejection(act({ action: 'transition', to: 'PICKED_UP' }));
    expect(error.message).toMatch(/caution/i);
  });
  it('parcours complet : contrat émis, signé, pièce vérifiée, photos de départ, puis livraison', async () => {
    readyAndPaid();
    await act({ action: 'reissue-contract' });
    expect(world.reservation.contractIssuedAt).toEqual(NOW);
    await act({ action: 'checks', idChecked: true, idType: 'CNI', contractSigned: true });
    expect(world.reservation).toMatchObject({ idChecked: true, idType: 'CNI', contractSignedAt: NOW });
    await act({ action: 'inspection', itemId: 'item_1', stage: 'DEPARTURE', outcome: 'GOOD', photos: [photo('a'), photo('b')] });
    const result = await act({ action: 'transition', to: 'PICKED_UP' });
    expect(result.status).toBe('PICKED_UP');
    expect(world.reservation.pickedUpAt).toEqual(NOW);
    expect(world.history).toContainEqual(expect.objectContaining({ fromStatus: 'READY', toStatus: 'PICKED_UP' }));
  });
  it('« contrat signé » exige que le contrat ait été émis ; une pièce vérifiée exige son type', async () => {
    readyAndPaid();
    expect((await rejection(act({ action: 'checks', idChecked: false, contractSigned: true }))).status).toBe(422);
    expect(() => reservationActionSchema.parse({ action: 'checks', idChecked: true, contractSigned: false })).toThrow();
  });
  it('un contrat signé ne se réémet plus', async () => {
    readyAndPaid();
    await act({ action: 'reissue-contract' });
    await act({ action: 'checks', idChecked: true, idType: 'CNI', contractSigned: true });
    expect((await rejection(act({ action: 'reissue-contract' }))).status).toBe(409);
  });
  it('au moins 2 photos, 6 au plus ; au départ la robe est en bon état', async () => {
    readyAndPaid();
    expect((await rejection(act({ action: 'inspection', itemId: 'item_1', stage: 'DEPARTURE', outcome: 'GOOD', photos: [photo('a')] }))).status).toBe(422);
    expect(() => reservationActionSchema.parse({ action: 'inspection', itemId: 'item_1', stage: 'DEPARTURE', outcome: 'GOOD', photos: Array.from({ length: 7 }, (_, i) => photo(`p${i}`)) })).toThrow();
    expect(() => reservationActionSchema.parse({ action: 'inspection', itemId: 'item_1', stage: 'DEPARTURE', outcome: 'DAMAGE', photos: [photo('a'), photo('b')] })).toThrow();
    expect(() => reservationActionSchema.parse({ action: 'inspection', itemId: 'item_1', stage: 'RETURN', outcome: 'GOOD', photos: [photo('a'), photo('a')] })).toThrow();
  });
  it('les photos de départ ne se refont plus une fois la robe livrée', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    expect((await rejection(act({ action: 'inspection', itemId: 'item_1', stage: 'DEPARTURE', outcome: 'GOOD', photos: [photo('a'), photo('b')] }))).status).toBe(409);
  });
});

describe('remise, livraison et ajustements (RM-03, RM-08)', () => {
  it('une remise recalcule l’acompte et exige un motif ; la livraison « à confirmer » reste inconnue', async () => {
    await act({ action: 'adjust', discountAmount: 5_000, discountReason: 'Première cliente', deliveryFee: null });
    expect(world.reservation).toMatchObject({ discountAmount: 5_000, discountReason: 'Première cliente', deliveryFee: null, downPayment: 10_000, balance: 10_000 });
    expect((await rejection(act({ action: 'adjust', discountAmount: 5_000, deliveryFee: 500 }))).status).toBe(422);
  });
  it('on ne baisse pas le dû sous ce que la cliente a déjà payé', async () => {
    setup({ reservation: { status: 'CONFIRMED', holdUntil: null } });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 12_500));
    expect((await rejection(act({ action: 'adjust', discountAmount: 10_000, discountReason: 'Geste', deliveryFee: 0 }))).status).toBe(422);
  });
  it('plus d’ajustement une fois la robe livrée', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    expect((await rejection(act({ action: 'adjust', discountAmount: 0, deliveryFee: 1_000 }))).status).toBe(409);
  });
});

describe('annulation (RM-28)', () => {
  const paidAndConfirmed = () => {
    setup({ reservation: { status: 'CONFIRMED', holdUntil: null } });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('DEPOSIT_RECEIVED', 40_000));
  };
  it('robe disponible : 25 % de l’acompte et la caution rendus, les dates se libèrent', async () => {
    paidAndConfirmed();
    await act({ action: 'cancel', reason: 'Changement de date', downPaymentRefund: 3_125, depositRefund: 40_000, extraRefund: 0, method: 'WAVE' });
    expect(world.reservation).toMatchObject({ status: 'CANCELLED', cancelReason: 'Changement de date', holdUntil: null, depositStatus: 'REFUNDED', paymentStatus: 'PARTLY_REFUNDED' });
    expect(world.payments.filter((p) => p.kind === 'REFUND')).toHaveLength(1);
    expect(world.payments.find((p) => p.kind === 'DEPOSIT_REFUNDED')?.amount).toBe(40_000);
    expect(world.occupations.every((o) => o.releasedAt !== null)).toBe(true);
    expect(world.audit.at(-1)).toMatchObject({ action: 'reservation.cancel' });
  });
  it('s’écarter du montant calculé exige un motif', async () => {
    paidAndConfirmed();
    const error = await rejection(act({ action: 'cancel', reason: 'Geste commercial', downPaymentRefund: 12_500, depositRefund: 40_000, extraRefund: 0, method: 'WAVE' }));
    expect(error.status).toBe(422);
    expect(world.reservation.status).toBe('CONFIRMED');
    await act({ action: 'cancel', reason: 'Geste commercial', downPaymentRefund: 12_500, depositRefund: 40_000, extraRefund: 0, method: 'WAVE', adjustmentNote: 'Décès dans la famille' });
    expect(world.reservation.status).toBe('CANCELLED');
  });
  it('ne rembourse jamais plus que ce qui a été reçu', async () => {
    paidAndConfirmed();
    expect((await rejection(act({ action: 'cancel', reason: 'Erreur', downPaymentRefund: 13_000, depositRefund: 40_000, extraRefund: 0, method: 'WAVE', adjustmentNote: 'x y z' }))).status).toBe(422);
    expect((await rejection(act({ action: 'cancel', reason: 'Erreur', downPaymentRefund: 3_125, depositRefund: 45_000, extraRefund: 0, method: 'WAVE', adjustmentNote: 'x y z' }))).status).toBe(422);
  });
  it('une demande sans paiement s’annule simplement, sans ligne d’argent', async () => {
    await act({ action: 'cancel', reason: 'La cliente renonce', downPaymentRefund: 0, depositRefund: 0, extraRefund: 0, method: 'OTHER' });
    expect(world.reservation.status).toBe('CANCELLED');
    expect(world.payments).toHaveLength(0);
  });
  it('plus d’annulation après la livraison', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    expect((await rejection(act({ action: 'cancel', reason: 'Trop tard', downPaymentRefund: 0, depositRefund: 0, extraRefund: 0, method: 'OTHER' }))).status).toBe(409);
  });
});

describe('retour, décompte et restitution de la caution (RM-30, RM-31, D-33, D-34)', () => {
  const returned = (outcome: 'GOOD' | 'DIRTY' | 'DAMAGE' | 'LOSS' = 'DIRTY', extra: Record<string, unknown> = {}) => {
    setup({
      reservation: { status: 'RETURNED', holdUntil: null, returnedAt: new Date('2027-03-14T16:00:00Z'), depositRefundDueAt: new Date('2027-03-15T16:00:00Z') },
      items: [{ inspections: [{ id: 'ri', stage: 'RETURN', photos: ['a', 'b'], outcome, damageAmount: null, cleaningAmount: outcome === 'DIRTY' ? 3_000 : null, notes: null, inspectedAt: NOW, ...extra }] }],
    });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000));
  };

  it('marquer « Rendue » fixe l’heure réelle du retour et l’échéance de restitution de la caution (24 h)', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    await act({ action: 'transition', to: 'RETURNED' });
    expect(world.reservation.returnedAt).toEqual(NOW);
    expect((world.reservation.depositRefundDueAt as Date).getTime()).toBe(NOW.getTime() + 24 * 3_600_000);
  });
  it('propose pénalité de retard et entretien, puis valide : la caution reste « reçue » jusqu’à sa restitution', async () => {
    returned('DIRTY');
    const view = await getAdminReservation('res_1', new Date('2027-03-14T18:00:00Z'));
    expect(view?.settlement?.lateDays).toBe(2); // 30 h après l’heure prévue : deux tranches de 24 h commencées
    expect(view?.settlement?.charges.map((c) => [c.kind, c.amount])).toEqual([
      ['LATE_PENALTY', 8_000],
      ['CLEANING_WITHHELD', 3_000],
    ]);

    await act({
      action: 'settle',
      charges: [
        { kind: 'LATE_PENALTY', amount: 8_000, note: 'Retard de 2 jours : 10 % de la caution par jour' },
        { kind: 'CLEANING_WITHHELD', itemId: 'item_1', amount: 3_000, note: 'Pressing refait' },
      ],
    });
    expect(world.reservation.settlementValidatedAt).toEqual(NOW);
    expect(world.payments.filter((p) => p.voidedAt === null && ['LATE_PENALTY', 'CLEANING_WITHHELD'].includes(p.kind))).toHaveLength(2);
    expect(world.reservation.depositStatus).toBe('RECEIVED');

    await act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 29_000 });
    expect(world.reservation.depositStatus).toBe('PARTLY_WITHHELD');
    const closed = await act({ action: 'transition', to: 'CLOSED' });
    expect(closed.status).toBe('CLOSED');
    expect(world.reservation.closedAt).toEqual(NOW);
  });
  it('on ne rend pas la caution avant la validation du décompte, ni plus que ce qui reste', async () => {
    returned('GOOD');
    expect((await rejection(act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 40_000 }))).status).toBe(422);
    await act({ action: 'settle', charges: [] });
    expect((await rejection(act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 40_001 }))).status).toBe(422);
    await act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 40_000 });
    expect(world.reservation.depositStatus).toBe('REFUNDED');
  });
  it('on ne clôture pas tant que la caution n’est pas rendue, ni tant que le contrôle manque', async () => {
    returned('GOOD');
    expect((await rejection(act({ action: 'transition', to: 'CLOSED' }))).status).toBe(409);
    setup({ reservation: { status: 'RETURNED', returnedAt: NOW, settlementValidatedAt: NOW } });
    expect((await rejection(act({ action: 'transition', to: 'CLOSED' }))).status).toBe(409);
  });
  it('revalider le décompte REMPLACE le précédent : les anciennes lignes sont annulées avec un motif, jamais supprimées', async () => {
    returned('DIRTY');
    await act({ action: 'settle', charges: [{ kind: 'CLEANING_WITHHELD', itemId: 'item_1', amount: 3_000, note: 'Pressing' }] });
    await act({ action: 'settle', charges: [{ kind: 'CLEANING_WITHHELD', itemId: 'item_1', amount: 2_000, note: 'Pressing, tarif réduit' }] });
    const cleaning = world.payments.filter((p) => p.kind === 'CLEANING_WITHHELD');
    expect(cleaning).toHaveLength(2);
    expect(cleaning[0]).toMatchObject({ amount: 3_000, voidReason: 'Décompte du retour recalculé.' });
    expect(cleaning[1]).toMatchObject({ amount: 2_000, voidedAt: null });
  });
  it('refuse le décompte une fois la caution rendue, ou une retenue qui ne correspond pas au contrôle', async () => {
    returned('DIRTY');
    expect((await rejection(act({ action: 'settle', charges: [{ kind: 'DAMAGE_WITHHELD', itemId: 'item_1', amount: 5_000, note: 'Déchirure' }] }))).status).toBe(422);
    expect((await rejection(act({ action: 'settle', charges: [{ kind: 'LATE_PENALTY', itemId: 'item_1', amount: 4_000, note: 'Retard' }] }))).status).toBe(422);
    await act({ action: 'settle', charges: [] });
    await act({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method: 'WAVE', amount: 40_000 });
    expect((await rejection(act({ action: 'settle', charges: [] }))).status).toBe(409);
  });
  it('perte : la caution est gardée en entier et la différence reste due jusqu’à son paiement (D-33)', async () => {
    returned('LOSS');
    world.items[0]!.replacementValueSnapshot = 120_000;
    const view = await getAdminReservation('res_1', NOW);
    expect(view?.settlement?.charges.find((charge) => charge.kind === 'LOSS_COMPENSATION')).toMatchObject({ amount: 95_000 });
    await act({ action: 'settle', charges: [{ kind: 'LOSS_COMPENSATION', itemId: 'item_1', amount: 95_000, note: 'Robe perdue' }] });
    expect(world.reservation.depositStatus).toBe('FULLY_WITHHELD');
    expect((await getAdminReservation('res_1', NOW))?.ledger.owedByCustomer).toBe(55_000);
    expect((await rejection(act({ action: 'transition', to: 'CLOSED' }))).status).toBe(409);
    await act({ action: 'payment', kind: 'EXTRA_CHARGE_PAID', method: 'CASH', amount: 55_000 });
    expect((await getAdminReservation('res_1', NOW))?.ledger.owedByCustomer).toBe(0);
    expect((await act({ action: 'transition', to: 'CLOSED' })).status).toBe('CLOSED');
  });
  it('modifier le contrôle du retour après validation oblige à revalider le décompte', async () => {
    returned('GOOD');
    await act({ action: 'settle', charges: [] });
    await act({ action: 'inspection', itemId: 'item_1', stage: 'RETURN', outcome: 'DAMAGE', damageAmount: 5_000, photos: [photo('c'), photo('d')] });
    expect(world.reservation.settlementValidatedAt).toBeNull();
  });
  it('les photos du retour se prennent seulement une fois la robe « Rendue »', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    expect((await rejection(act({ action: 'inspection', itemId: 'item_1', stage: 'RETURN', outcome: 'GOOD', photos: [photo('a'), photo('b')] }))).status).toBe(409);
  });
});

describe('ligne sur mesure (RM-46, D-35)', () => {
  it('à la confirmation, l’exemplaire est créé « En confection », inactif, avec son occupation', async () => {
    setup({ items: [{ kind: 'MADE_TO_MEASURE', variantId: null, sizeSnapshot: null }] });
    world.occupations.length = 0;
    await act({ action: 'payment', kind: 'DOWN_PAYMENT', method: 'WAVE', amount: 12_500 });
    expect(world.variants).toHaveLength(1);
    expect(world.variants[0]).toMatchObject({ label: 'Sur mesure LOC-7K3M9QXP', condition: 'En confection', isActive: false, productId: 'prod_1' });
    expect(world.items[0]?.variantId).toBe(world.variants[0]?.id);
    expect(world.occupations).toHaveLength(1);
    expect((world.occupations[0]?.blockedUntil as Date).toISOString()).toBe('2027-03-14T10:00:00.000Z'); // retour + 24 h de battement
  });
  it('une robe sur mesure passe par la confection et rejoint le stock après son premier retour en bon état', async () => {
    setup({ reservation: { status: 'CONFIRMED', holdUntil: null }, items: [{ kind: 'MADE_TO_MEASURE', variantId: 'var_mtm' }] });
    world.variants.push({ id: 'var_mtm', isActive: false, condition: 'En confection' });
    world.payments.push(line('DOWN_PAYMENT', 12_500));
    expect((await rejection(act({ action: 'transition', to: 'READY' }))).status).toBe(409);
    await act({ action: 'transition', to: 'IN_PRODUCTION' });
    expect(world.reservation.status).toBe('IN_PRODUCTION');
    expect((await act({ action: 'transition', to: 'READY' })).status).toBe('READY');

    setup({ reservation: { status: 'RETURNED', settlementValidatedAt: NOW, returnedAt: NOW }, items: [{ kind: 'MADE_TO_MEASURE', variantId: 'var_mtm', inspections: [{ id: 'ri', stage: 'RETURN', photos: ['a', 'b'], outcome: 'GOOD' }] }] });
    world.variants.push({ id: 'var_mtm', isActive: false, condition: 'En confection' });
    world.payments.push(line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000), line('DEPOSIT_REFUNDED', 40_000));
    await act({ action: 'transition', to: 'CLOSED' });
    expect(world.variants[0]).toMatchObject({ isActive: true, condition: null });
  });
});

describe('blocage prolongé, notes, contrat figé', () => {
  it('prolonge le blocage d’une demande non confirmée, jamais d’une réservation confirmée', async () => {
    await act({ action: 'extend-hold', hours: 24 });
    expect((world.reservation.holdUntil as Date).getTime()).toBe(new Date('2027-02-03T10:00:00Z').getTime() + 24 * 3_600_000);
    setup({ reservation: { status: 'CONFIRMED', holdUntil: null } });
    expect((await rejection(act({ action: 'extend-hold', hours: 24 }))).status).toBe(409);
  });
  it('la note interne se modifie à tout moment, et se vide', async () => {
    setup({ reservation: { status: 'CLOSED' } });
    await act({ action: 'note', note: 'Cliente fidèle' });
    expect(world.reservation.internalNote).toBe('Cliente fidèle');
    await act({ action: 'note', note: '' });
    expect(world.reservation.internalNote).toBeNull();
  });
  it('le contrat se fige à la première émission : le second téléchargement rend le même document', async () => {
    const first = await getContractForPdf('res_1', ADMIN, NOW);
    expect(world.reservation.contractIssuedAt).toEqual(NOW);
    const second = await getContractForPdf('res_1', ADMIN, new Date('2027-02-05T09:00:00Z'));
    expect(second.issuedAt).toBe(first.issuedAt);
    expect(first.amounts).toMatchObject({ rentalTotal: 25_000, deposit: 40_000, deliveryFee: 500 });
  });
  it('pas de contrat pour une réservation expirée ou annulée', async () => {
    setup({ reservation: { status: 'CANCELLED' } });
    expect((await rejection(getContractForPdf('res_1', ADMIN, NOW))).status).toBe(409);
  });
});

describe('fiche : ce que Leno’o voit', () => {
  it('propose les messages de l’étape et un contrat « à réémettre » quand un montant a changé', async () => {
    setup({ reservation: { status: 'READY', holdUntil: null } });
    await act({ action: 'reissue-contract' });
    expect((await getAdminReservation('res_1', NOW))?.contract.stale).toBe(false);
    world.reservation.deliveryFee = 1_000;
    const view = await getAdminReservation('res_1', NOW);
    expect(view?.contract.stale).toBe(true);
    expect(view?.messages.map((m) => m.key)).toEqual(['deposit-reminder', 'delivery-eve']);
    expect(view?.messages[0]?.url).toContain('wa.me/2250700000000');
  });
  it('signale un retour dépassé avec le nombre de jours', async () => {
    setup({ reservation: { status: 'PICKED_UP' } });
    expect((await getAdminReservation('res_1', new Date('2027-03-14T11:00:00Z')))?.lateDays).toBe(2); // 25 h après l’heure prévue : deux tranches de 24 h commencées
  });
  it('une réservation inconnue renvoie null', async () => {
    setup();
    (holder.prisma as ReturnType<typeof makeFakeDb>['prisma']).reservation.findUnique.mockResolvedValueOnce(null as never);
    expect(await getAdminReservation('nope', NOW)).toBeNull();
  });
});
