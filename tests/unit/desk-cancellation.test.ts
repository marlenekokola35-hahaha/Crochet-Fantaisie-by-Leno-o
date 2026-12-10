import { describe, expect, it } from 'vitest';
import { proposeCancellation, type CancelInput } from '@/lib/rental/desk/cancellation';
import { checkDiscount, netLineRentals, percentOf } from '@/lib/rental/desk/amounts';

const base: CancelInput = {
  lines: [{ kind: 'AVAILABLE', rentalAmount: 25_000 }],
  discountAmount: 0,
  downPaymentReceived: 12_500,
  balanceReceived: 0,
  rentalRefunded: 0,
  depositRefundable: 40_000,
  refundPercent: 25,
};

describe('annulation (RM-28, D-13)', () => {
  it('robe disponible : caution reçue + 25 % de l’acompte (3 125 sur 12 500)', () => {
    const proposal = proposeCancellation(base);
    expect(proposal.downPaymentRefund).toBe(3_125);
    expect(proposal.depositRefund).toBe(40_000);
    expect(proposal.total).toBe(43_125);
    expect(proposal.keptFromDownPayment).toBe(9_375);
  });
  it('robe en confection : la caution seule', () => {
    const proposal = proposeCancellation({ ...base, lines: [{ kind: 'MADE_TO_MEASURE', rentalAmount: 25_000 }] });
    expect(proposal.downPaymentRefund).toBe(0);
    expect(proposal.depositRefund).toBe(40_000);
    expect(proposal.keptFromDownPayment).toBe(12_500);
  });
  it('réservation mixte : la règle s’applique ligne par ligne, au prorata de l’acompte', () => {
    const proposal = proposeCancellation({
      ...base,
      lines: [
        { kind: 'AVAILABLE', rentalAmount: 20_000 },
        { kind: 'MADE_TO_MEASURE', rentalAmount: 20_000 },
      ],
      downPaymentReceived: 20_000,
      depositRefundable: 70_000,
    });
    // moitié de l’acompte (10 000) rattachée à la robe disponible : 25 % = 2 500
    expect(proposal.downPaymentRefund).toBe(2_500);
    expect(proposal.depositRefund).toBe(70_000);
  });
  it('sans acompte reçu (demande seulement), rien à rendre', () => {
    const proposal = proposeCancellation({ ...base, downPaymentReceived: 0, depositRefundable: 0 });
    expect(proposal.total).toBe(0);
  });
  it('un solde déjà payé est signalé mais proposé à 0 : la règle ne le couvre pas', () => {
    const proposal = proposeCancellation({ ...base, balanceReceived: 12_500 });
    expect(proposal.balanceReceived).toBe(12_500);
    expect(proposal.total).toBe(43_125);
  });
  it('ne rend jamais plus que ce qui reste de l’acompte déjà remboursé', () => {
    const proposal = proposeCancellation({ ...base, rentalRefunded: 12_000 });
    expect(proposal.downPaymentRefund).toBe(500);
  });
  it('le pourcentage vient des réglages', () => {
    expect(proposeCancellation({ ...base, refundPercent: 50 }).downPaymentRefund).toBe(6_250);
  });
});

describe('montants après remise', () => {
  it('la remise se répartit au prorata et la somme est exacte', () => {
    const shares = netLineRentals([30_000, 20_000, 10_000], 7_000);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(53_000);
    expect(shares.every((s) => Number.isInteger(s))).toBe(true);
  });
  it('sans remise, chaque ligne garde son montant', () => {
    expect(netLineRentals([25_000, 15_000], 0)).toEqual([25_000, 15_000]);
  });
  it('arrondi au plus proche', () => {
    expect(percentOf(12_500, 25)).toBe(3_125);
    expect(percentOf(333, 10)).toBe(33);
  });
  it('une remise exige un motif et ne dépasse pas la location (RM-08)', () => {
    expect(checkDiscount(25_000, 5_000, '').ok).toBe(false);
    expect(checkDiscount(25_000, 5_000, 'Première cliente').ok).toBe(true);
    expect(checkDiscount(25_000, 30_000, 'x').ok).toBe(false);
    expect(checkDiscount(25_000, 0, null).ok).toBe(true);
    expect(checkDiscount(25_000, -1, 'x').ok).toBe(false);
  });
});
