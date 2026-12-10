import { describe, expect, it } from 'vitest';
import { checkManualPayment, revenueBetween, revenueEvents, summarizeLedger, type DatedLedgerLine, type LedgerLine, type LedgerReservation } from '@/lib/rental/desk/ledger';

const reservation = (patch: Partial<LedgerReservation> = {}): LedgerReservation => ({
  status: 'REQUESTED',
  rentalTotal: 25_000,
  discountAmount: 0,
  deliveryFee: 500,
  downPayment: 12_500,
  depositTotal: 40_000,
  ...patch,
});
const line = (kind: LedgerLine['kind'], amount: number, voided = false): LedgerLine => ({ kind, amount, voided });

describe('statut de paiement calculé (RM-22)', () => {
  it('acompte attendu tant que rien n’est reçu', () => {
    expect(summarizeLedger(reservation(), []).paymentStatus).toBe('DOWN_PAYMENT_DUE');
  });
  it('acompte reçu dès que le montant demandé est atteint, soldée quand tout est payé (livraison comprise)', () => {
    expect(summarizeLedger(reservation(), [line('DOWN_PAYMENT', 12_500)]).paymentStatus).toBe('DOWN_PAYMENT_RECEIVED');
    const half = summarizeLedger(reservation(), [line('DOWN_PAYMENT', 12_500), line('BALANCE', 12_500)]);
    expect(half.paymentStatus).toBe('DOWN_PAYMENT_RECEIVED'); // il reste 500 FCFA de livraison
    expect(half.rentalOutstanding).toBe(500);
    expect(summarizeLedger(reservation(), [line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000)]).paymentStatus).toBe('PAID');
  });
  it('les frais de livraison « à confirmer » ne comptent pas comme 0 : ils sont signalés comme inconnus (RM-03)', () => {
    const summary = summarizeLedger(reservation({ deliveryFee: null }), [line('DOWN_PAYMENT', 12_500), line('BALANCE', 12_500)]);
    expect(summary.deliveryFeeKnown).toBe(false);
    expect(summary.rentalDue).toBe(25_000);
    expect(summary.paymentStatus).toBe('PAID');
  });
  it('une ligne annulée ne compte plus (RM-24)', () => {
    const summary = summarizeLedger(reservation(), [line('DOWN_PAYMENT', 12_500, true)]);
    expect(summary.downPaymentReceived).toBe(0);
    expect(summary.paymentStatus).toBe('DOWN_PAYMENT_DUE');
  });
  it('la remise réduit ce qui est dû', () => {
    const summary = summarizeLedger(reservation({ discountAmount: 5_000, deliveryFee: 0, downPayment: 10_000 }), [line('DOWN_PAYMENT', 10_000), line('BALANCE', 10_000)]);
    expect(summary.rentalDue).toBe(20_000);
    expect(summary.paymentStatus).toBe('PAID');
  });
  it('remboursée en partie dès qu’un remboursement de location existe', () => {
    expect(summarizeLedger(reservation({ status: 'CANCELLED' }), [line('DOWN_PAYMENT', 12_500), line('REFUND', 3_125)]).paymentStatus).toBe('PARTLY_REFUNDED');
  });
});

describe('statut de caution calculé (RM-22)', () => {
  it('non due avant la confirmation, attendue ensuite', () => {
    expect(summarizeLedger(reservation({ status: 'REQUESTED' }), []).depositStatus).toBe('NOT_DUE');
    expect(summarizeLedger(reservation({ status: 'CONFIRMED' }), []).depositStatus).toBe('EXPECTED');
  });
  it('sans caution demandée, la caution n’est jamais due', () => {
    expect(summarizeLedger(reservation({ status: 'CONFIRMED', depositTotal: 0 }), []).depositStatus).toBe('NOT_DUE');
  });
  it('reçue seulement quand la caution est complète ; un versement partiel reste « attendue »', () => {
    expect(summarizeLedger(reservation({ status: 'CONFIRMED' }), [line('DEPOSIT_RECEIVED', 20_000)]).depositStatus).toBe('EXPECTED');
    expect(summarizeLedger(reservation({ status: 'CONFIRMED' }), [line('DEPOSIT_RECEIVED', 40_000)]).depositStatus).toBe('RECEIVED');
  });
  it('restituée en entier, retenue en partie, retenue en totalité', () => {
    const base = reservation({ status: 'RETURNED' });
    expect(summarizeLedger(base, [line('DEPOSIT_RECEIVED', 40_000), line('DEPOSIT_REFUNDED', 40_000)]).depositStatus).toBe('REFUNDED');
    const partly = summarizeLedger(base, [line('DEPOSIT_RECEIVED', 40_000), line('CLEANING_WITHHELD', 5_000), line('DEPOSIT_REFUNDED', 35_000)]);
    expect(partly.depositStatus).toBe('PARTLY_WITHHELD');
    expect(partly.depositRefundable).toBe(0);
    expect(summarizeLedger(base, [line('DEPOSIT_RECEIVED', 40_000), line('LOSS_COMPENSATION', 40_000)]).depositStatus).toBe('FULLY_WITHHELD');
  });
  it('tant que la caution n’est pas rendue, elle reste « reçue » avec le montant à rendre calculé', () => {
    const summary = summarizeLedger(reservation({ status: 'RETURNED' }), [line('DEPOSIT_RECEIVED', 40_000), line('LATE_PENALTY', 4_000)]);
    expect(summary.depositStatus).toBe('RECEIVED');
    expect(summary.depositRefundable).toBe(36_000);
  });
});

describe('charges prises sur la caution, surplus dû (D-18, D-33)', () => {
  it('une retenue plus grande que la caution laisse un solde dû, réglé par un complément', () => {
    const lines = [line('DEPOSIT_RECEIVED', 40_000), line('DAMAGE_WITHHELD', 55_000)];
    const summary = summarizeLedger(reservation({ status: 'RETURNED' }), lines);
    expect(summary.chargesFromDeposit).toBe(40_000);
    expect(summary.owedByCustomer).toBe(15_000);
    expect(summary.depositRefundable).toBe(0);
    expect(summarizeLedger(reservation({ status: 'RETURNED' }), [...lines, line('EXTRA_CHARGE_PAID', 15_000)]).owedByCustomer).toBe(0);
  });
  it('la pénalité et la retenue d’entretien sont distinctes', () => {
    const summary = summarizeLedger(reservation({ status: 'RETURNED' }), [line('DEPOSIT_RECEIVED', 40_000), line('LATE_PENALTY', 4_000), line('CLEANING_WITHHELD', 3_000)]);
    expect(summary.charges.LATE_PENALTY).toBe(4_000);
    expect(summary.charges.CLEANING_WITHHELD).toBe(3_000);
    expect(summary.depositRefundable).toBe(33_000);
  });
});

describe('saisie d’une ligne : ce qui est refusé', () => {
  const ok = (r: LedgerReservation, lines: LedgerLine[], kind: LedgerLine['kind'], amount: number) => checkManualPayment(r, summarizeLedger(r, lines), kind, amount);
  it('refuse un montant non entier, nul, négatif ou énorme', () => {
    const r = reservation();
    for (const amount of [0, -5, 12.5, Number.NaN, 20_000_000]) expect(ok(r, [], 'DOWN_PAYMENT', amount).ok).toBe(false);
  });
  it('un acompte ne dépasse pas l’acompte restant ; le reste se saisit en solde', () => {
    const r = reservation();
    expect(ok(r, [], 'DOWN_PAYMENT', 12_500).ok).toBe(true);
    const tooMuch = ok(r, [], 'DOWN_PAYMENT', 20_000);
    expect(tooMuch.ok).toBe(false);
    expect(ok(r, [line('DOWN_PAYMENT', 12_500)], 'DOWN_PAYMENT', 100).ok).toBe(false);
  });
  it('un solde ne dépasse pas ce qui reste à payer', () => {
    const r = reservation();
    expect(ok(r, [line('DOWN_PAYMENT', 12_500)], 'BALANCE', 13_000).ok).toBe(true);
    expect(ok(r, [line('DOWN_PAYMENT', 12_500)], 'BALANCE', 13_001).ok).toBe(false);
  });
  it('aucun paiement sur une demande expirée ou annulée', () => {
    expect(ok(reservation({ status: 'EXPIRED' }), [], 'DOWN_PAYMENT', 1_000).ok).toBe(false);
    expect(ok(reservation({ status: 'CANCELLED' }), [], 'BALANCE', 1_000).ok).toBe(false);
  });
  it('la caution ne se reçoit qu’après confirmation et avant la livraison (D-32)', () => {
    expect(ok(reservation({ status: 'REQUESTED' }), [], 'DEPOSIT_RECEIVED', 40_000).ok).toBe(false);
    expect(ok(reservation({ status: 'CONFIRMED' }), [], 'DEPOSIT_RECEIVED', 40_000).ok).toBe(true);
    expect(ok(reservation({ status: 'PICKED_UP' }), [], 'DEPOSIT_RECEIVED', 40_000).ok).toBe(false);
    expect(ok(reservation({ status: 'CONFIRMED' }), [line('DEPOSIT_RECEIVED', 40_000)], 'DEPOSIT_RECEIVED', 1).ok).toBe(false);
  });
  it('la caution ne se rend qu’après le décompte validé, et jamais plus que ce qui est détenu', () => {
    const lines = [line('DEPOSIT_RECEIVED', 40_000)];
    expect(ok(reservation({ status: 'RETURNED', settlementValidated: false }), lines, 'DEPOSIT_REFUNDED', 40_000).ok).toBe(false);
    expect(ok(reservation({ status: 'RETURNED', settlementValidated: true }), lines, 'DEPOSIT_REFUNDED', 40_000).ok).toBe(true);
    expect(ok(reservation({ status: 'RETURNED', settlementValidated: true }), lines, 'DEPOSIT_REFUNDED', 40_001).ok).toBe(false);
    expect(ok(reservation({ status: 'PICKED_UP', settlementValidated: true }), lines, 'DEPOSIT_REFUNDED', 100).ok).toBe(false);
  });
  it('un remboursement de location ne dépasse pas ce qui a été reçu', () => {
    const r = reservation({ status: 'CANCELLED' });
    expect(ok(r, [line('DOWN_PAYMENT', 12_500)], 'REFUND', 3_125).ok).toBe(true);
    expect(ok(r, [line('DOWN_PAYMENT', 12_500)], 'REFUND', 12_501).ok).toBe(false);
    expect(ok(r, [], 'REFUND', 100).ok).toBe(false);
  });
  it('les retenues et pénalités ne se saisissent pas une à une', () => {
    for (const kind of ['LATE_PENALTY', 'DAMAGE_WITHHELD', 'CLEANING_WITHHELD', 'LOSS_COMPENSATION'] as const) {
      expect(ok(reservation({ status: 'RETURNED' }), [line('DEPOSIT_RECEIVED', 40_000)], kind, 1_000).ok).toBe(false);
    }
  });
});

describe('chiffre d’affaires hors caution (RM-25)', () => {
  const at = (day: number): Date => new Date(Date.UTC(2027, 0, day));
  const dated = (kind: LedgerLine['kind'], amount: number, day: number, voided = false): DatedLedgerLine => ({ kind, amount, voided, receivedAt: at(day) });

  it('acomptes et soldes comptent ; la caution reçue et rendue n’y est jamais', () => {
    const lines = [dated('DOWN_PAYMENT', 12_500, 2), dated('DEPOSIT_RECEIVED', 40_000, 3), dated('BALANCE', 12_500, 20), dated('DEPOSIT_REFUNDED', 40_000, 30)];
    expect(revenueBetween([lines], at(1), at(31))).toBe(25_000);
  });
  it('seule la part de charges retenue sur la caution compte ; le surplus dû compte quand il est payé', () => {
    const lines = [dated('DEPOSIT_RECEIVED', 40_000, 3), dated('DAMAGE_WITHHELD', 55_000, 25)];
    expect(revenueBetween([lines], at(1), at(31))).toBe(40_000);
    const paid = [...lines, dated('EXTRA_CHARGE_PAID', 15_000, 27)];
    expect(revenueBetween([paid], at(1), at(31))).toBe(55_000);
  });
  it('une pénalité de 4 000 sur une caution de 40 000 : 4 000 de chiffre d’affaires, 36 000 rendus', () => {
    const lines = [dated('DEPOSIT_RECEIVED', 40_000, 3), dated('LATE_PENALTY', 4_000, 25), dated('DEPOSIT_REFUNDED', 36_000, 26)];
    expect(revenueBetween([lines], at(1), at(31))).toBe(4_000);
  });
  it('un remboursement de location retranche ; les lignes annulées sont ignorées', () => {
    const lines = [dated('DOWN_PAYMENT', 12_500, 2), dated('REFUND', 3_125, 5), dated('BALANCE', 9_999, 6, true)];
    expect(revenueBetween([lines], at(1), at(31))).toBe(9_375);
  });
  it('la période est un intervalle semi-ouvert par date de saisie', () => {
    const lines = [dated('DOWN_PAYMENT', 10_000, 31), dated('BALANCE', 5_000, 1)];
    expect(revenueBetween([lines], at(1), at(31))).toBe(5_000);
    expect(revenueEvents(lines)).toHaveLength(2);
  });
});
