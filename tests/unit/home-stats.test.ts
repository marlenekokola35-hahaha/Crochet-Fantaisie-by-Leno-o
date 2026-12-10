import { describe, expect, it } from 'vitest';

import { visibleStats, type StatsConfig } from '@/lib/home-stats';

const base: StatsConfig = { baselineDeliveries: null, baselineCustomers: null, minToShow: 10 };

describe('visibleStats', () => {
  it('n\'affiche aucun nombre sous le seuil', () => {
    expect(visibleStats({ deliveries: 3, customers: 2 }, base)).toEqual({ deliveries: null, customers: null });
  });

  it('affiche ce que la base compte une fois le seuil atteint', () => {
    expect(visibleStats({ deliveries: 12, customers: 10 }, base)).toEqual({ deliveries: 12, customers: 10 });
  });

  it('ajoute la valeur de départ fournie par Leno\'o', () => {
    expect(visibleStats({ deliveries: 4, customers: 1 }, { ...base, baselineDeliveries: 40, baselineCustomers: 25 })).toEqual({ deliveries: 44, customers: 26 });
  });

  it('ignore les valeurs négatives, non finies ou décimales', () => {
    const config = { ...base, baselineDeliveries: -5, baselineCustomers: Number.NaN };
    expect(visibleStats({ deliveries: 11.9, customers: Infinity }, config)).toEqual({ deliveries: 11, customers: null });
  });
});
