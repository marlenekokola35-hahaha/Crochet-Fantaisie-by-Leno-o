import { describe, expect, it } from 'vitest';
import { blockWindow, buildPlanning, cellFor, daysInMonth, MAX_BLOCK_DAYS, monthKey, parseMonth, shiftMonth, type PlanningOccupation } from '@/lib/rental/desk/planning';
import { depositRefundDeadline, isRefundOverdue, isReturnLate, monthRange, todayRange } from '@/lib/rental/desk/today';
import { advanceFor, canCancelCreation, checkCreationPayment, creationTransitions, statusAfterPayment, statusAfterVoid, summarizeCreation, type CreationFigures, type CreationLine } from '@/lib/rental/desk/creation';

const at = (iso: string): Date => new Date(iso);
const occupation = (patch: Partial<PlanningOccupation>): PlanningOccupation => ({
  id: 'o1',
  variantId: 'v1',
  startsAt: at('2027-02-27T10:00:00Z'),
  blockedUntil: at('2027-03-01T10:00:00Z'),
  type: 'RESERVATION',
  reservationId: 'r1',
  reservationReference: 'LOC-AAAAAAAA',
  reservationStatus: 'CONFIRMED',
  reason: null,
  ...patch,
});

describe('planning (RM-11, RM-49)', () => {
  it('lit et écrit le mois dans l’adresse ; un paramètre invalide est refusé', () => {
    expect(parseMonth('2027-02')).toEqual({ year: 2027, monthIndex: 1 });
    expect(parseMonth('2027-13')).toBeNull();
    expect(parseMonth('février')).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
    expect(monthKey(2027, 1)).toBe('2027-02');
    expect(shiftMonth(2027, 11, 1)).toEqual({ year: 2028, monthIndex: 0 });
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, monthIndex: 11 });
    expect(daysInMonth(2028, 1)).toBe(29);
  });
  it('robe louée du 27 à 10 h, retour le 28 à 10 h, battement jusqu’au 1er à 10 h (3 jours de planning)', () => {
    const [row] = buildPlanning({ year: 2027, monthIndex: 1, variantIds: ['v1'], occupations: [occupation({})] });
    const state = (day: number) => row?.cells[day - 1]?.state;
    expect(state(26)).toBe('FREE');
    expect(state(27)).toBe('PARTIAL'); // livrée à 10 h
    expect(state(28)).toBe('FULL');
    expect(row?.cells).toHaveLength(28);
  });
  it('le jour de la remise en disponibilité est partiel (le 1er mars jusqu’à 10 h)', () => {
    const [row] = buildPlanning({ year: 2027, monthIndex: 2, variantIds: ['v1'], occupations: [occupation({})] });
    expect(row?.cells[0]?.state).toBe('PARTIAL');
    expect(row?.cells[1]?.state).toBe('FREE');
  });
  it('un blocage est une occupation comme une autre, distinguée par son type', () => {
    const cell = cellFor(at('2027-02-10T00:00:00Z'), [occupation({ id: 'b1', type: 'BLOCK', startsAt: at('2027-02-10T00:00:00Z'), blockedUntil: at('2027-02-12T00:00:00Z'), reservationId: null })]);
    expect(cell).toMatchObject({ state: 'FULL', type: 'BLOCK', occupationId: 'b1' });
  });
  it('les occupations des autres exemplaires ou des autres mois n’apparaissent pas', () => {
    const rows = buildPlanning({ year: 2027, monthIndex: 5, variantIds: ['v1', 'v2'], occupations: [occupation({}), occupation({ id: 'o2', variantId: 'v2', startsAt: at('2027-06-03T00:00:00Z'), blockedUntil: at('2027-06-04T00:00:00Z') })] });
    expect(rows[0]?.cells.every((c) => c.state === 'FREE')).toBe(true);
    expect(rows[1]?.cells[2]?.state).toBe('FULL');
  });
  it('un blocage inclut ses deux jours et reste borné', () => {
    const window = blockWindow(at('2027-02-10T15:00:00Z'), at('2027-02-12T03:00:00Z'));
    expect(window?.startsAt.toISOString()).toBe('2027-02-10T00:00:00.000Z');
    expect(window?.blockedUntil.toISOString()).toBe('2027-02-13T00:00:00.000Z');
    expect(blockWindow(at('2027-02-12T00:00:00Z'), at('2027-02-10T00:00:00Z'))).toBeNull();
    expect(blockWindow(at('2027-01-01T00:00:00Z'), at(`2027-0${4}-${String(10).padStart(2, '0')}T00:00:00Z`))).toBeNull();
    expect(MAX_BLOCK_DAYS).toBe(90);
  });
});

describe('écran « Aujourd’hui »', () => {
  const now = at('2027-02-15T14:30:00Z');
  it('bornes du jour et du mois (Bouaké = UTC+0)', () => {
    expect(todayRange(now).from.toISOString()).toBe('2027-02-15T00:00:00.000Z');
    expect(todayRange(now).to.toISOString()).toBe('2027-02-16T00:00:00.000Z');
    expect(monthRange(now).from.toISOString()).toBe('2027-02-01T00:00:00.000Z');
    expect(monthRange(now).to.toISOString()).toBe('2027-03-01T00:00:00.000Z');
  });
  it('en retard : robe livrée dont l’heure de retour est passée', () => {
    expect(isReturnLate('PICKED_UP', at('2027-02-15T10:00:00Z'), now)).toBe(true);
    expect(isReturnLate('PICKED_UP', at('2027-02-16T10:00:00Z'), now)).toBe(false);
    expect(isReturnLate('RETURNED', at('2027-02-10T10:00:00Z'), now)).toBe(false);
  });
  it('caution à restituer au plus tard 24 h après le retour', () => {
    const due = depositRefundDeadline(at('2027-02-14T10:00:00Z'), 24);
    expect(due.toISOString()).toBe('2027-02-15T10:00:00.000Z');
    expect(isRefundOverdue(due, 40_000, now)).toBe(true);
    expect(isRefundOverdue(due, 0, now)).toBe(false);
    expect(isRefundOverdue(null, 40_000, now)).toBe(false);
  });
});

describe('commande de création (RM-52, D-40)', () => {
  const order = (patch: Partial<CreationFigures> = {}): CreationFigures => ({ status: 'REQUESTED', totalAmount: 60_000, advanceAmount: 30_000, ...patch });
  const line = (kind: CreationLine['kind'], amount: number, voided = false): CreationLine => ({ kind, amount, voided });

  it('avance de 50 % du prix convenu', () => {
    expect(advanceFor(60_000, 50)).toBe(30_000);
    expect(advanceFor(45_001, 50)).toBe(22_501);
  });
  it('la commande est validée à la réception de l’avance', () => {
    const summary = summarizeCreation(order(), [line('ADVANCE', 30_000)]);
    expect(summary.advancePaid).toBe(true);
    expect(statusAfterPayment(order(), summary)).toBe('ADVANCE_RECEIVED');
    expect(statusAfterPayment(order(), summarizeCreation(order(), [line('ADVANCE', 10_000)]))).toBeNull();
  });
  it('le solde se règle seulement après la vidéo, et déclenche « Solde reçu »', () => {
    const lines = [line('ADVANCE', 30_000)];
    expect(checkCreationPayment(order({ status: 'IN_PRODUCTION' }), summarizeCreation(order({ status: 'IN_PRODUCTION' }), lines), 'BALANCE', 30_000).ok).toBe(false);
    const video = order({ status: 'VIDEO_SENT' });
    expect(checkCreationPayment(video, summarizeCreation(video, lines), 'BALANCE', 30_000).ok).toBe(true);
    expect(checkCreationPayment(video, summarizeCreation(video, lines), 'BALANCE', 30_001).ok).toBe(false);
    const paid = summarizeCreation(video, [...lines, line('BALANCE', 30_000)]);
    expect(paid.fullyPaid).toBe(true);
    expect(statusAfterPayment(video, paid)).toBe('BALANCE_RECEIVED');
  });
  it('la livraison exige le solde reçu avant (D-40)', () => {
    const received = order({ status: 'BALANCE_RECEIVED' });
    expect(creationTransitions(received, summarizeCreation(received, [line('ADVANCE', 30_000), line('BALANCE', 30_000)]))[0]?.blocked).toEqual([]);
    expect(creationTransitions(received, summarizeCreation(received, [line('ADVANCE', 30_000)]))[0]?.blocked.length).toBe(1);
  });
  it('une avance annulée ramène à « Demandée » ; une ligne annulée ne compte plus', () => {
    const accepted = order({ status: 'ADVANCE_RECEIVED' });
    const summary = summarizeCreation(accepted, [line('ADVANCE', 30_000, true)]);
    expect(summary.received).toBe(0);
    expect(statusAfterVoid(accepted, summary)).toBe('REQUESTED');
    expect(statusAfterVoid(order({ status: 'IN_PRODUCTION' }), summary)).toBeNull();
  });
  it('un remboursement ne dépasse pas ce qui a été reçu ; une commande livrée ne s’annule pas', () => {
    const o = order({ status: 'IN_PRODUCTION' });
    const summary = summarizeCreation(o, [line('ADVANCE', 30_000)]);
    expect(checkCreationPayment(o, summary, 'REFUND', 30_000).ok).toBe(true);
    expect(checkCreationPayment(o, summary, 'REFUND', 30_001).ok).toBe(false);
    expect(canCancelCreation('IN_PRODUCTION')).toBe(true);
    expect(canCancelCreation('DELIVERED')).toBe(false);
    expect(canCancelCreation('CANCELLED')).toBe(false);
  });
  it('aucun calendrier, aucune caution : les montants ne portent que prix, avance, solde', () => {
    const summary = summarizeCreation(order(), []);
    expect(Object.keys(summary).sort()).toEqual(['advanceOutstanding', 'advancePaid', 'advanceReceived', 'balanceReceived', 'fullyPaid', 'outstanding', 'received', 'refunded']);
  });
});
