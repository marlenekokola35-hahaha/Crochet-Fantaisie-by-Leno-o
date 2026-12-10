import { describe, expect, it } from 'vitest';
import { cancellationRefund, depositDueAt, depositStatus, lateDays, latePenalty, rentalPaymentStatus, replacementBalance, revenue, type PaymentLine } from '@/lib/rental/policy';
import { DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);

describe('annulation (RM-28)', () => {
  it('robe disponible : caution reçue + 25 % de l’acompte', () => {
    const refund = cancellationRefund({ lines: [{ kind: 'AVAILABLE', rentalAmount: 80_000 }], downPaymentPaid: 40_000, depositReceived: 30_000, settings: DEFAULT_RENTAL_SETTINGS });
    expect(refund).toEqual({ depositRefund: 30_000, downPaymentRefund: 10_000, total: 40_000 });
  });

  it('robe en confection : caution seulement', () => {
    const refund = cancellationRefund({ lines: [{ kind: 'MADE_TO_MEASURE', rentalAmount: 80_000 }], downPaymentPaid: 40_000, depositReceived: 30_000, settings: DEFAULT_RENTAL_SETTINGS });
    expect(refund).toEqual({ depositRefund: 30_000, downPaymentRefund: 0, total: 30_000 });
  });

  it('réservation mixte : règle ligne par ligne, au prorata de l’acompte', () => {
    const refund = cancellationRefund({
      lines: [{ kind: 'AVAILABLE', rentalAmount: 60_000 }, { kind: 'MADE_TO_MEASURE', rentalAmount: 40_000 }],
      downPaymentPaid: 50_000,
      depositReceived: 0,
      settings: DEFAULT_RENTAL_SETTINGS,
    });
    expect(refund.downPaymentRefund).toBe(7_500); // 25 % de la part « disponible » de l'acompte (30 000)
  });
});

describe('retard (RM-31, P-02)', () => {
  const due = at('11-28T10:00');

  it('chaque jour entamé compte', () => {
    expect(lateDays(due, at('11-28T10:00'))).toBe(0);
    expect(lateDays(due, at('11-28T09:00'))).toBe(0);
    expect(lateDays(due, new Date(due.getTime() + 1))).toBe(1);
    expect(lateDays(due, at('11-29T11:00'))).toBe(2);
  });

  it('pénalité : jours entamés × 10 % de la caution', () => {
    expect(latePenalty({ dueAt: due, returnedAt: at('11-29T11:00'), deposit: 40_000, settings: DEFAULT_RENTAL_SETTINGS })).toBe(8_000);
    expect(latePenalty({ dueAt: due, returnedAt: due, deposit: 40_000, settings: DEFAULT_RENTAL_SETTINGS })).toBe(0);
  });
});

describe('échéance de la caution (RM-27)', () => {
  it('14 jours avant le retrait pour une robe disponible, 30 jours pour une robe à confectionner', () => {
    expect(depositDueAt(at('12-20T10:00'), 'AVAILABLE', DEFAULT_RENTAL_SETTINGS)).toEqual(at('12-06T10:00'));
    expect(depositDueAt(at('12-20T10:00'), 'MADE_TO_MEASURE', DEFAULT_RENTAL_SETTINGS)).toEqual(at('11-20T10:00'));
  });
});

describe('robe perdue (RM-30, D-33)', () => {
  it('location et caution versées sont imputées ; la cliente paie la différence', () => {
    expect(replacementBalance({ replacementValue: 150_000, rentalPaid: 30_000, depositPaid: 40_000 })).toEqual({ imputed: 70_000, toPay: 80_000 });
    expect(replacementBalance({ replacementValue: 50_000, rentalPaid: 30_000, depositPaid: 40_000 })).toEqual({ imputed: 50_000, toPay: 0 });
  });
});

describe('statuts calculés et chiffre d’affaires (RM-22 à RM-25)', () => {
  const line = (kind: PaymentLine['kind'], amount: number, voided = false): PaymentLine => ({ kind, amount, voided });

  it('paiement : acompte attendu → acompte reçu → soldé ; remboursé en partie', () => {
    const base = { total: 70_000, downPayment: 35_000 };
    expect(rentalPaymentStatus({ ...base, payments: [] })).toBe('DOWN_PAYMENT_DUE');
    expect(rentalPaymentStatus({ ...base, payments: [line('DOWN_PAYMENT', 35_000)] })).toBe('DOWN_PAYMENT_RECEIVED');
    expect(rentalPaymentStatus({ ...base, payments: [line('DOWN_PAYMENT', 35_000), line('BALANCE', 35_000)] })).toBe('PAID');
    expect(rentalPaymentStatus({ ...base, payments: [line('DOWN_PAYMENT', 35_000), line('REFUND', 10_000)] })).toBe('PARTLY_REFUNDED');
  });

  it('une ligne annulée avec un motif ne compte plus', () => {
    expect(rentalPaymentStatus({ total: 70_000, downPayment: 35_000, payments: [line('DOWN_PAYMENT', 35_000, true)] })).toBe('DOWN_PAYMENT_DUE');
  });

  it('caution : non due → attendue → reçue → restituée / retenue en partie / en totalité', () => {
    expect(depositStatus({ required: 0, payments: [] })).toBe('NOT_DUE');
    expect(depositStatus({ required: 40_000, payments: [] })).toBe('EXPECTED');
    expect(depositStatus({ required: 40_000, payments: [line('DEPOSIT_RECEIVED', 40_000)] })).toBe('RECEIVED');
    expect(depositStatus({ required: 40_000, payments: [line('DEPOSIT_RECEIVED', 40_000), line('DEPOSIT_REFUNDED', 40_000)] })).toBe('REFUNDED');
    expect(depositStatus({ required: 40_000, payments: [line('DEPOSIT_RECEIVED', 40_000), line('CLEANING_WITHHELD', 5_000), line('DEPOSIT_REFUNDED', 35_000)] })).toBe('PARTLY_WITHHELD');
    expect(depositStatus({ required: 40_000, payments: [line('DEPOSIT_RECEIVED', 40_000), line('DAMAGE_WITHHELD', 40_000)] })).toBe('FULLY_WITHHELD');
  });

  it('la caution n’est pas un revenu : seuls acomptes, soldes, pénalités et retenues comptent, moins les remboursements', () => {
    const payments = [
      line('DOWN_PAYMENT', 35_000), line('BALANCE', 35_000), line('DEPOSIT_RECEIVED', 40_000), line('DEPOSIT_REFUNDED', 35_000),
      line('CLEANING_WITHHELD', 5_000), line('LATE_PENALTY', 4_000), line('REFUND', 6_000),
    ];
    expect(revenue(payments)).toBe(35_000 + 35_000 + 5_000 + 4_000 - 6_000);
  });
});
