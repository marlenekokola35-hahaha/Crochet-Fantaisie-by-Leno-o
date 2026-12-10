import { DAY_MS, type LineKind, type RentalSettings } from './rules';

// Annulation, retard, caution, perte et statuts de paiement (CDC §3.5 à §3.8). Les montants sont proposés à Leno'o qui les valide ;
// les statuts sont CALCULÉS à partir des lignes de paiement, jamais saisis à la main (RM-22).

export interface CancellationLine {
  kind: LineKind;
  /** Montant de location de la ligne, après remise. */
  rentalAmount: number;
}

/**
 * Montant à restituer en cas d'annulation (RM-28) : caution reçue + 25 % de l'acompte pour une robe disponible ; caution seulement pour une robe
 * en confection. Réservation mixte : règle ligne par ligne, au prorata de l'acompte versé. ❓ le délai limite d'annulation n'est pas encore défini.
 */
export function cancellationRefund(input: {
  lines: readonly CancellationLine[];
  downPaymentPaid: number;
  depositReceived: number;
  settings: Pick<RentalSettings, 'cancelRefundPercent'>;
}): { depositRefund: number; downPaymentRefund: number; total: number } {
  const { lines, downPaymentPaid, depositReceived, settings } = input;
  const totalRental = lines.reduce((sum, line) => sum + line.rentalAmount, 0);
  const availableRental = lines.filter((line) => line.kind === 'AVAILABLE').reduce((sum, line) => sum + line.rentalAmount, 0);
  const availableShare = totalRental > 0 ? (downPaymentPaid * availableRental) / totalRental : 0;
  const downPaymentRefund = Math.round((availableShare * settings.cancelRefundPercent) / 100);
  return { depositRefund: depositReceived, downPaymentRefund, total: depositReceived + downPaymentRefund };
}

/** Jours de retard : chaque jour entamé compte (P-02). 0 si la robe est rendue à l'heure ou avant. */
export function lateDays(dueAt: Date, returnedAt: Date): number {
  const late = returnedAt.getTime() - dueAt.getTime();
  return late > 0 ? Math.ceil(late / DAY_MS) : 0;
}

/** Pénalité de retard proposée (RM-31) : jours entamés × pourcentage de la caution par jour. Aucun plafond n'est défini dans le cahier. */
export function latePenalty(input: { dueAt: Date; returnedAt: Date; deposit: number; settings: Pick<RentalSettings, 'latePenaltyPercent'> }): number {
  const days = lateDays(input.dueAt, input.returnedAt);
  return days * Math.round((input.deposit * input.settings.latePenaltyPercent) / 100);
}

/** Échéance de la caution (RM-27) : 14 jours avant le retrait pour une robe disponible, 30 jours pour une robe à confectionner. */
export function depositDueAt(pickupAt: Date, kind: LineKind, settings: Pick<RentalSettings, 'depositDueDaysAvailable' | 'depositDueDaysCustom'>): Date {
  const days = kind === 'AVAILABLE' ? settings.depositDueDaysAvailable : settings.depositDueDaysCustom;
  return new Date(pickupAt.getTime() - days * DAY_MS);
}

/** Robe perdue ou irréparable (RM-30, D-33) : valeur de remplacement due ; location et caution déjà versées sont imputées, la cliente paie la différence. */
export function replacementBalance(input: { replacementValue: number; rentalPaid: number; depositPaid: number }): { imputed: number; toPay: number } {
  const imputed = Math.min(input.replacementValue, input.rentalPaid + input.depositPaid);
  return { imputed, toPay: input.replacementValue - imputed };
}

// ---------- Paiements (RM-23 à RM-25) ----------

export type PaymentKind =
  | 'DOWN_PAYMENT'
  | 'BALANCE'
  | 'DEPOSIT_RECEIVED'
  | 'DEPOSIT_REFUNDED'
  | 'DAMAGE_WITHHELD'
  | 'CLEANING_WITHHELD'
  | 'LOSS_COMPENSATION'
  | 'LATE_PENALTY'
  | 'REFUND';

/** Une ligne annulée avec un motif ne compte plus (RM-24 : on annule, on ne supprime jamais). */
export interface PaymentLine {
  kind: PaymentKind;
  amount: number;
  voided?: boolean;
}

const sumOf = (payments: readonly PaymentLine[], ...kinds: PaymentKind[]): number =>
  payments.filter((payment) => !payment.voided && kinds.includes(payment.kind)).reduce((sum, payment) => sum + payment.amount, 0);

export type RentalPaymentStatus = 'DOWN_PAYMENT_DUE' | 'DOWN_PAYMENT_RECEIVED' | 'PAID' | 'PARTLY_REFUNDED';

/** Statut de paiement de la location (RM-22) : acompte attendu → acompte reçu → soldé ; remboursé en partie après une annulation. */
export function rentalPaymentStatus(input: { total: number; downPayment: number; payments: readonly PaymentLine[] }): RentalPaymentStatus {
  const paid = sumOf(input.payments, 'DOWN_PAYMENT', 'BALANCE');
  if (sumOf(input.payments, 'REFUND') > 0) return 'PARTLY_REFUNDED';
  if (input.total > 0 && paid >= input.total) return 'PAID';
  if (paid >= input.downPayment && input.downPayment > 0) return 'DOWN_PAYMENT_RECEIVED';
  return 'DOWN_PAYMENT_DUE';
}

export type DepositStatus = 'NOT_DUE' | 'EXPECTED' | 'RECEIVED' | 'REFUNDED' | 'PARTLY_WITHHELD' | 'FULLY_WITHHELD';

/** Statut de la caution (RM-22). `required` = 0 : non due (robe sans caution, ou réservation pas encore confirmée selon l'appelant). */
export function depositStatus(input: { required: number; payments: readonly PaymentLine[] }): DepositStatus {
  const received = sumOf(input.payments, 'DEPOSIT_RECEIVED');
  const refunded = sumOf(input.payments, 'DEPOSIT_REFUNDED');
  const withheld = sumOf(input.payments, 'DAMAGE_WITHHELD', 'CLEANING_WITHHELD');
  if (input.required <= 0 && received === 0) return 'NOT_DUE';
  if (received === 0) return 'EXPECTED';
  if (refunded === 0 && withheld === 0) return 'RECEIVED';
  if (withheld >= received) return 'FULLY_WITHHELD';
  if (withheld > 0) return 'PARTLY_WITHHELD';
  return 'REFUNDED';
}

/**
 * Chiffre d'affaires (RM-25) : acomptes + soldes + pénalités + retenues − remboursements (l'essayage est gratuit, D-39).
 * Les cautions reçues et restituées n'y sont PAS : la caution n'est pas un revenu.
 * ❓ « Compensation perte » n'est pas citée par RM-25 : elle est comptée à part ici tant que Leno'o n'a pas tranché.
 */
export function revenue(payments: readonly PaymentLine[]): number {
  return sumOf(payments, 'DOWN_PAYMENT', 'BALANCE', 'LATE_PENALTY', 'DAMAGE_WITHHELD', 'CLEANING_WITHHELD') - sumOf(payments, 'REFUND');
}
