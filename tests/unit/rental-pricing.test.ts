import { describe, expect, it } from 'vitest';
import { computeAmounts, creationAmounts, eventRentalPrice, photographerRentalPrice, plannedReturn, rentalSlots } from '@/lib/rental/pricing';
import { DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);

describe('durée par tranche de 24 h (RM-06)', () => {
  it('24 h = 1 tranche ; chaque tranche commencée compte', () => {
    expect(rentalSlots(at('11-27T10:00'), at('11-28T10:00'))).toBe(1);
    expect(rentalSlots(at('11-27T10:00'), at('11-28T10:01'))).toBe(2);
    expect(rentalSlots(at('11-27T10:00'), at('11-29T10:00'))).toBe(2);
    expect(rentalSlots(at('11-27T10:00'), at('11-29T10:01'))).toBe(3);
  });

  it('un retour avant le retrait est refusé ; retour prévu = retrait + n × 24 h', () => {
    expect(() => rentalSlots(at('11-28T10:00'), at('11-27T10:00'))).toThrow();
    expect(plannedReturn(at('11-27T10:00'), 2)).toEqual(at('11-29T10:00'));
    expect(() => plannedReturn(at('11-27T10:00'), 0)).toThrow();
  });
});

describe('tarifs (RM-05, RM-06, RM-07)', () => {
  const rates = { price24h: 30_000, priceExtra24h: 20_000 };

  it('événement : prix de base, puis prix par 24 h supplémentaire', () => {
    expect(eventRentalPrice(rates, 1)).toBe(30_000);
    expect(eventRentalPrice(rates, 3)).toBe(70_000);
  });

  it('photographe : forfait choisi plus heures supplémentaires', () => {
    const photo = { shootingFlat: 15_000, halfDayFlat: 25_000, extraHour: 5_000 };
    expect(photographerRentalPrice(photo, 'SHOOTING')).toBe(15_000);
    expect(photographerRentalPrice(photo, 'HALF_DAY', 2)).toBe(35_000);
    expect(() => photographerRentalPrice(photo, 'SHOOTING', -1)).toThrow();
  });
});

describe('montants (RM-01, RM-02, RM-08)', () => {
  it('acompte 50 % ; acompte + solde = total ; la caution reste à part', () => {
    const amounts = computeAmounts({ rental: 70_000, deposit: 40_000 }, DEFAULT_RENTAL_SETTINGS);
    expect(amounts).toEqual({ rental: 70_000, discount: 0, total: 70_000, downPayment: 35_000, balance: 35_000, deposit: 40_000 });
  });

  it('montants entiers : l’arrondi ne perd jamais un franc', () => {
    const amounts = computeAmounts({ rental: 10_001, deposit: 30_000 }, DEFAULT_RENTAL_SETTINGS);
    expect(Number.isInteger(amounts.downPayment)).toBe(true);
    expect(amounts.downPayment + amounts.balance).toBe(10_001);
  });

  it('la remise saisie à la main est plafonnée à la location', () => {
    const amounts = computeAmounts({ rental: 30_000, discount: 5_000, deposit: 30_000 }, DEFAULT_RENTAL_SETTINGS);
    expect(amounts.total).toBe(25_000);
    expect(computeAmounts({ rental: 30_000, discount: 99_999, deposit: 30_000 }, DEFAULT_RENTAL_SETTINGS).total).toBe(0);
  });

  it('un montant négatif ou décimal est refusé', () => {
    expect(() => computeAmounts({ rental: -1, deposit: 0 }, DEFAULT_RENTAL_SETTINGS)).toThrow();
    expect(() => computeAmounts({ rental: 100.5, deposit: 0 }, DEFAULT_RENTAL_SETTINGS)).toThrow();
  });
});

describe('commande de création (RM-52, D-40)', () => {
  it('avance de 50 %, solde avant la livraison ; avance + solde = total', () => {
    expect(creationAmounts({ total: 80_000 }, DEFAULT_RENTAL_SETTINGS)).toEqual({ total: 80_000, advance: 40_000, balance: 40_000 });
    const odd = creationAmounts({ total: 10_001 }, DEFAULT_RENTAL_SETTINGS);
    expect(odd.advance + odd.balance).toBe(10_001);
  });

  it('un total négatif ou décimal est refusé', () => {
    expect(() => creationAmounts({ total: -5 }, DEFAULT_RENTAL_SETTINGS)).toThrow();
    expect(() => creationAmounts({ total: 10.5 }, DEFAULT_RENTAL_SETTINGS)).toThrow();
  });
});
