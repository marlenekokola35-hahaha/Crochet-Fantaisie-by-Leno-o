import { describe, expect, it } from 'vitest';
import { blockInputSchema } from '@/lib/validation/block.schema';
import { creationInputSchema } from '@/lib/validation/creation.schema';
import { paymentNumbersSchema } from '@/lib/validation/payment-numbers.schema';
import { reservationActionSchema } from '@/lib/validation/reservation-admin.schema';
import { parseAmount, todayInputValue } from '@/lib/rental/desk/display';
import { parsePaymentNumbers } from '@/lib/rental/desk/messages';

describe('saisie des montants', () => {
  it('lit un montant avec ou sans espaces, jamais 0 par défaut', () => {
    expect(parseAmount('12 500')).toBe(12_500);
    expect(parseAmount('12500')).toBe(12_500);
    expect(parseAmount('12\u202f500')).toBe(12_500);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('12,5')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1234567890')).toBeNull();
    expect(todayInputValue(new Date('2027-02-02T23:59:00Z'))).toBe('2027-02-02');
  });
});

describe('actions du back-office : ce que le serveur refuse avant même de regarder la base', () => {
  const parse = (value: unknown) => reservationActionSchema.safeParse(value);
  it('un statut ne se saisit pas : seules les étapes manuelles sont acceptées', () => {
    for (const to of ['CONFIRMED', 'CANCELLED', 'EXPIRED', 'REQUESTED']) expect(parse({ action: 'transition', to }).success).toBe(false);
    for (const to of ['IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CLOSED']) expect(parse({ action: 'transition', to }).success).toBe(true);
  });
  it('un paiement saisi à la main ne peut pas être une retenue ou une pénalité', () => {
    for (const kind of ['LATE_PENALTY', 'DAMAGE_WITHHELD', 'CLEANING_WITHHELD', 'LOSS_COMPENSATION']) {
      expect(parse({ action: 'payment', kind, method: 'WAVE', amount: 1_000 }).success).toBe(false);
    }
    expect(parse({ action: 'payment', kind: 'DEPOSIT_RECEIVED', method: 'CASH', amount: 40_000 }).success).toBe(true);
  });
  it('les montants sont des entiers positifs de FCFA, plafonnés', () => {
    for (const amount of [0, -1, 1.5, 10_000_001, '5000', null]) expect(parse({ action: 'payment', kind: 'BALANCE', method: 'WAVE', amount }).success).toBe(false);
  });
  it('une action inconnue est refusée', () => {
    expect(parse({ action: 'delete-everything' }).success).toBe(false);
    expect(parse({}).success).toBe(false);
  });
  it('la livraison peut rester « à confirmer » (null) ou être offerte (0), mais pas négative', () => {
    expect(parse({ action: 'adjust', discountAmount: 0, deliveryFee: null }).success).toBe(true);
    expect(parse({ action: 'adjust', discountAmount: 0, deliveryFee: 0 }).success).toBe(true);
    expect(parse({ action: 'adjust', discountAmount: 0, deliveryFee: -500 }).success).toBe(false);
    expect(parse({ action: 'adjust', discountAmount: 0 }).success).toBe(false);
  });
  it('le décompte limite le nombre de lignes et exige un motif par ligne', () => {
    expect(parse({ action: 'settle', charges: [{ kind: 'LATE_PENALTY', amount: 4_000, note: '' }] }).success).toBe(false);
    expect(parse({ action: 'settle', charges: [{ kind: 'LATE_PENALTY', amount: 4_000, note: 'Retard de 1 jour' }] }).success).toBe(true);
    expect(parse({ action: 'settle', charges: Array.from({ length: 21 }, () => ({ kind: 'LATE_PENALTY', amount: 1, note: 'abc' })) }).success).toBe(false);
  });
  it('le blocage prolongé reste entre 1 h et une semaine', () => {
    expect(parse({ action: 'extend-hold', hours: 0 }).success).toBe(false);
    expect(parse({ action: 'extend-hold', hours: 169 }).success).toBe(false);
    expect(parse({ action: 'extend-hold', hours: 72 }).success).toBe(true);
  });
  it('le texte est nettoyé (espaces en trop) avant d’aller plus loin', () => {
    const result = parse({ action: 'void-payment', paymentId: 'p1', reason: '   Saisi deux fois   ' });
    expect(result.success && result.data.action === 'void-payment' ? result.data.reason : null).toBe('Saisi deux fois');
  });
});

describe('blocage, commande de création, numéros de paiement', () => {
  it('un blocage veut un exemplaire, deux jours valides et un motif connu', () => {
    const ok = { variantId: 'v1', startDay: '2027-03-01', endDay: '2027-03-03', reason: 'TOUCH_UP' };
    expect(blockInputSchema.safeParse(ok).success).toBe(true);
    expect(blockInputSchema.safeParse({ ...ok, startDay: '01/03/2027' }).success).toBe(false);
    expect(blockInputSchema.safeParse({ ...ok, startDay: '2027-02-30' }).success).toBe(false);
    expect(blockInputSchema.safeParse({ ...ok, reason: 'VACANCES' }).success).toBe(false);
    expect(blockInputSchema.safeParse({ ...ok, variantId: '' }).success).toBe(false);
  });
  it('une commande de création veut un nom, un téléphone valide, une description et un prix entier positif', () => {
    const ok = { fullName: 'Awa Koné', phone: '0700000000', title: 'Robe de mariée', totalAmount: 60_000 };
    const parsed = creationInputSchema.safeParse(ok);
    expect(parsed.success && parsed.data.phoneE164.startsWith('+225')).toBe(true);
    expect(creationInputSchema.safeParse({ ...ok, totalAmount: 0 }).success).toBe(false);
    expect(creationInputSchema.safeParse({ ...ok, totalAmount: 1.5 }).success).toBe(false);
    expect(creationInputSchema.safeParse({ ...ok, title: 'ab' }).success).toBe(false);
    expect(creationInputSchema.safeParse({ ...ok, fullName: '' }).success).toBe(false);
    expect(creationInputSchema.safeParse({ ...ok, promisedOn: 'demain' }).success).toBe(false);
  });
  it('les numéros de paiement ne contiennent que des chiffres ; un champ vide retire le numéro', () => {
    expect(paymentNumbersSchema.safeParse({ wave: '+225 01 53 50 53 27', orange: '' }).success).toBe(true);
    expect(paymentNumbersSchema.safeParse({ wave: '<script>' }).success).toBe(false);
    expect(paymentNumbersSchema.safeParse({ mtn: '123' }).success).toBe(false);
    expect(parsePaymentNumbers({ wave: '+225 01 53 50 53 27', orange: '' })).toEqual([{ label: 'Wave', number: '+225 01 53 50 53 27' }]);
  });
});
