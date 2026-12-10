import { describe, expect, it } from 'vitest';
import { SASPAY_DEFAULT_FEE_MODE } from '@/lib/constants/saspay';
import {
  extractHints,
  onlineDownPaymentOffer,
  paidAmountAcceptable,
  parseProviderAmount,
  paymentReviewReason,
  pickAttemptByPaidAmount,
  toDecimalAmount,
} from '@/lib/rental/online-payment';

const NOW = new Date('2026-12-10T10:00:00Z');
const LATER = new Date('2026-12-12T10:00:00Z');
const BEFORE = new Date('2026-12-09T10:00:00Z');

describe('paiement en ligne de l’acompte : ce qu’on propose', () => {
  it('propose l’acompte restant d’une demande dont les dates sont encore bloquées', () => {
    expect(onlineDownPaymentOffer({ status: 'REQUESTED', holdUntil: LATER, now: NOW, downPaymentOutstanding: 12500 })).toEqual({ amount: 12500 });
  });

  it('ne propose plus rien quand le blocage des dates est échu (elles ont pu être reprises)', () => {
    expect(onlineDownPaymentOffer({ status: 'REQUESTED', holdUntil: BEFORE, now: NOW, downPaymentOutstanding: 12500 })).toBeNull();
    expect(onlineDownPaymentOffer({ status: 'REQUESTED', holdUntil: NOW, now: NOW, downPaymentOutstanding: 12500 })).toBeNull();
  });

  it('propose le reste d’un acompte déjà entamé, même une fois confirmée', () => {
    expect(onlineDownPaymentOffer({ status: 'CONFIRMED', holdUntil: null, now: NOW, downPaymentOutstanding: 5000 })).toEqual({ amount: 5000 });
  });

  it('ne propose rien quand l’acompte est reçu en entier', () => {
    expect(onlineDownPaymentOffer({ status: 'CONFIRMED', holdUntil: null, now: NOW, downPaymentOutstanding: 0 })).toBeNull();
  });

  it('ne propose rien sur une réservation expirée, annulée, remise ou terminée', () => {
    for (const status of ['EXPIRED', 'CANCELLED', 'PICKED_UP', 'RETURNED', 'CLOSED'] as const) {
      expect(onlineDownPaymentOffer({ status, holdUntil: LATER, now: NOW, downPaymentOutstanding: 12500 })).toBeNull();
    }
  });

  it('refuse un montant qui n’est pas un entier positif', () => {
    expect(onlineDownPaymentOffer({ status: 'REQUESTED', holdUntil: LATER, now: NOW, downPaymentOutstanding: 1250.5 })).toBeNull();
    expect(onlineDownPaymentOffer({ status: 'REQUESTED', holdUntil: LATER, now: NOW, downPaymentOutstanding: -10 })).toBeNull();
  });
});

describe('montants échangés avec le prestataire', () => {
  it('écrit un montant en chaîne décimale', () => {
    expect(toDecimalAmount(12500)).toBe('12500.00');
  });

  it('refuse un montant invalide', () => {
    expect(() => toDecimalAmount(0)).toThrow();
    expect(() => toDecimalAmount(12.5)).toThrow();
  });

  it('lit un montant du prestataire, ou null s’il n’est pas exploitable', () => {
    expect(parseProviderAmount('2000.00')).toBe(2000);
    expect(parseProviderAmount('2000')).toBe(2000);
    expect(parseProviderAmount(2000)).toBe(2000);
    expect(parseProviderAmount('  2000.00 ')).toBe(2000);
    expect(parseProviderAmount('2000.50')).toBeNull();
    expect(parseProviderAmount('-5')).toBeNull();
    expect(parseProviderAmount('1e3')).toBeNull();
    expect(parseProviderAmount('abc')).toBeNull();
    expect(parseProviderAmount('')).toBeNull();
    expect(parseProviderAmount(undefined)).toBeNull();
    expect(parseProviderAmount(NaN)).toBeNull();
  });
});

describe('le montant payé est-il celui qu’on attendait ?', () => {
  it('exige le montant exact quand le prestataire le donne, quel que soit le mode des frais', () => {
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', amount: '12500.00' })).toBe(true);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', amount: '12000.00' })).toBe(false);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'ADD_ON', amount: '13000.00' })).toBe(false);
  });

  it('sans montant, se fie au net : égal si les frais s’ajoutent, plus bas (jamais plus haut) s’ils sont prélevés', () => {
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'ADD_ON', netAmount: '12500.00' })).toBe(true);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'ADD_ON', netAmount: '12000.00' })).toBe(false);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', netAmount: '12000.00' })).toBe(true);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', netAmount: '13000.00' })).toBe(false);
  });

  it('ne crédite jamais au hasard : rien d’exploitable, ou net nul, refuse', () => {
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED' })).toBe(false);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', netAmount: '0.00' })).toBe(false);
    expect(paidAmountAcceptable({ expected: 12500, feeMode: 'DEDUCTED', netAmount: 'n/a' })).toBe(false);
  });

  it('explique pourquoi un paiement part « à vérifier »', () => {
    expect(paymentReviewReason({ expected: 12500, feeMode: 'DEDUCTED', currency: 'XOF', amount: '12500.00', netAmount: '12000.00' })).toBeNull();
    expect(paymentReviewReason({ expected: 12500, feeMode: 'DEDUCTED', currency: 'USD', amount: '12500.00', netAmount: null })).toContain('Devise');
    expect(paymentReviewReason({ expected: 12500, feeMode: 'DEDUCTED', currency: null, amount: '12500.00', netAmount: null })).toContain('inconnue');
    expect(paymentReviewReason({ expected: 12500, feeMode: 'DEDUCTED', currency: 'XOF', amount: '9000.00', netAmount: null })).toContain('ne correspond pas');
  });
});

describe('choisir la tentative réglée', () => {
  const attempts = [{ id: 'a', amount: 12500 }, { id: 'b', amount: 5000 }];

  it('prend la tentative au montant exact', () => {
    expect(pickAttemptByPaidAmount(attempts, { amount: '5000.00', netAmount: null }, 'DEDUCTED')?.id).toBe('b');
  });

  it('avec des frais prélevés, prend la plus petite tentative compatible avec le net', () => {
    expect(pickAttemptByPaidAmount(attempts, { amount: undefined, netAmount: '4800.00' }, 'DEDUCTED')?.id).toBe('b');
  });

  it('ne prend rien quand aucune tentative ne correspond', () => {
    expect(pickAttemptByPaidAmount(attempts, { amount: '999999.00', netAmount: null }, 'ADD_ON')).toBeUndefined();
    expect(pickAttemptByPaidAmount([], { amount: '5000.00', netAmount: null }, 'ADD_ON')).toBeUndefined();
  });
});

describe('rattacher un événement du prestataire à notre tentative', () => {
  it('lit nos identifiants dans metadata (le plus fiable)', () => {
    const hints = extractHints({ id: 'pay_1', metadata: { attempt_id: 'att_9', reservation_reference: 'LOC-7K3M9QXP' } });
    expect(hints).toEqual({ paymentId: 'pay_1', attemptIds: ['att_9'], sessionIds: [], references: ['LOC-7K3M9QXP'] });
  });

  it('lit la session de paiement, sous plusieurs formes', () => {
    expect(extractHints({ payment_id: 'pay_2', checkout_session: 'cs_1' }).sessionIds).toEqual(['cs_1']);
    expect(extractHints({ checkout_session: { id: 'cs_2', slug: 'abc' } }).sessionIds).toEqual(['cs_2', 'abc']);
  });

  it('retrouve une référence de réservation dans le libellé', () => {
    expect(extractHints({ description: 'Acompte LOC-7K3M9QXP — Crochet Fantaisie' }).references).toEqual(['LOC-7K3M9QXP']);
    expect(extractHints({ description: 'Acompte LOC-IIIIIIII' }).references).toEqual([]); // I, L, O, U n'existent pas dans les références
  });

  it('fusionne plusieurs sources et ignore les valeurs démesurées', () => {
    const hints = extractHints({ id: 'pay_3' }, { metadata: { attempt_id: 'x'.repeat(500) } }, { metadata: { attempt_id: 'att_1' } });
    expect(hints.paymentId).toBe('pay_3');
    expect(hints.attemptIds).toEqual(['att_1']);
  });

  it('ne plante pas sur autre chose qu’un objet', () => {
    expect(extractHints(null, 'texte', 42, [])).toEqual({ paymentId: null, attemptIds: [], sessionIds: [], references: [] });
  });
});

describe('décisions de Leno’o (7 déc. 2026)', () => {
  it('les frais SasPay sont déduits : la cliente paie le montant affiché', () => {
    expect(SASPAY_DEFAULT_FEE_MODE).toBe('DEDUCTED');
  });
});
