import { describe, expect, it } from 'vitest';
import { computeLateFee, lateDays } from '@/lib/rental/desk/late-fee';
import { lossCharge, proposeSettlement, type SettlementItem } from '@/lib/rental/desk/settlement';

const planned = new Date('2027-02-10T10:00:00Z');
const hours = (n: number): Date => new Date(planned.getTime() + n * 3_600_000);

describe('retard de retour (D-17, RM-31, §24)', () => {
  it('aucun retard à l’heure prévue ou avant', () => {
    expect(lateDays(planned, planned)).toBe(0);
    expect(lateDays(planned, hours(-5))).toBe(0);
  });
  it('chaque tranche de 24 h commencée compte, sans tolérance', () => {
    expect(lateDays(planned, hours(1))).toBe(1);
    expect(lateDays(planned, hours(24))).toBe(1);
    expect(lateDays(planned, hours(25))).toBe(2);
    expect(lateDays(planned, hours(72))).toBe(3);
  });
  it('10 % PAR JOUR de la CAUTION, jamais du prix de location (4 000 FCFA par jour sur 40 000)', () => {
    const fee = computeLateFee({ plannedReturnAt: planned, returnedAt: hours(30), depositTotal: 40_000, percentPerDay: 10 });
    expect(fee).toEqual({ days: 2, perDay: 4_000, amount: 8_000 });
  });
  it('un retard d’un jour applique exactement 10 % de la caution', () => {
    expect(computeLateFee({ plannedReturnAt: planned, returnedAt: hours(2), depositTotal: 30_000, percentPerDay: 10 }).amount).toBe(3_000);
  });
  it('le taux vient des réglages', () => {
    expect(computeLateFee({ plannedReturnAt: planned, returnedAt: hours(2), depositTotal: 30_000, percentPerDay: 5 }).amount).toBe(1_500);
  });
  it('sans retard, aucune pénalité', () => {
    expect(computeLateFee({ plannedReturnAt: planned, returnedAt: planned, depositTotal: 40_000, percentPerDay: 10 }).amount).toBe(0);
  });
});

describe('perte ou robe irréparable (D-33)', () => {
  it('location + caution couvrent la valeur : Leno’o garde la caution en entier, rien de plus n’est dû', () => {
    expect(lossCharge({ replacementValue: 60_000, netRental: 25_000, depositAmount: 40_000 })).toBe(40_000);
  });
  it('sinon la cliente paie la différence en plus de la caution', () => {
    expect(lossCharge({ replacementValue: 120_000, netRental: 25_000, depositAmount: 40_000 })).toBe(95_000);
  });
});

const item = (patch: Partial<SettlementItem> = {}): SettlementItem => ({
  itemId: 'i1',
  name: 'Robe Émeraude',
  outcome: 'GOOD',
  rentalAmount: 25_000,
  depositAmount: 40_000,
  replacementValue: 90_000,
  cleaningAmount: null,
  damageAmount: null,
  ...patch,
});
const proposal = (items: SettlementItem[], returnedAfterHours = 0) =>
  proposeSettlement({ plannedReturnAt: planned, returnedAt: hours(returnedAfterHours), depositTotal: 40_000, latePercent: 10, discountAmount: 0, items });

describe('décompte du retour (RM-30)', () => {
  it('robe en bon état et à l’heure : aucune charge', () => {
    const result = proposal([item()]);
    expect(result.charges).toEqual([]);
    expect(result.total).toBe(0);
  });
  it('robe rendue sale : frais d’entretien réels retenus, distincts de la pénalité de retard', () => {
    const result = proposal([item({ outcome: 'DIRTY', cleaningAmount: 3_000 })], 2);
    expect(result.charges.map((c) => c.kind)).toEqual(['LATE_PENALTY', 'CLEANING_WITHHELD']);
    expect(result.charges[0]?.amount).toBe(4_000);
    expect(result.charges[1]?.amount).toBe(3_000);
    expect(result.total).toBe(7_000);
  });
  it('dégâts réparables : coût exact de la réparation', () => {
    const result = proposal([item({ outcome: 'DAMAGE', damageAmount: 12_000 })]);
    expect(result.charges).toHaveLength(1);
    expect(result.charges[0]).toMatchObject({ kind: 'DAMAGE_WITHHELD', amount: 12_000 });
  });
  it('un montant d’entretien ou de réparation non saisi n’est jamais inventé', () => {
    const dirty = proposal([item({ outcome: 'DIRTY' })]);
    expect(dirty.charges[0]?.amount).toBeNull();
    expect(dirty.missing).toHaveLength(1);
    expect(proposal([item({ outcome: 'DAMAGE' })]).missing).toHaveLength(1);
  });
  it('perte : valeur de remplacement moins location et caution imputées ; valeur absente = à saisir', () => {
    const lost = proposal([item({ outcome: 'LOSS', replacementValue: 120_000 })]);
    expect(lost.charges[0]).toMatchObject({ kind: 'LOSS_COMPENSATION', amount: 95_000 });
    const unknown = proposal([item({ outcome: 'LOSS', replacementValue: null })]);
    expect(unknown.charges[0]?.amount).toBeNull();
    expect(unknown.missing).toHaveLength(1);
  });
  it('la remise réduit la location imputée sur la perte', () => {
    const result = proposeSettlement({ plannedReturnAt: planned, returnedAt: planned, depositTotal: 40_000, latePercent: 10, discountAmount: 5_000, items: [item({ outcome: 'LOSS', replacementValue: 120_000 })] });
    expect(result.charges[0]?.amount).toBe(100_000);
  });
  it('plusieurs robes : une charge par robe concernée', () => {
    const result = proposal([item(), item({ itemId: 'i2', name: 'Robe Or', outcome: 'DAMAGE', damageAmount: 8_000 })]);
    expect(result.charges).toHaveLength(1);
    expect(result.charges[0]?.itemId).toBe('i2');
  });
});
