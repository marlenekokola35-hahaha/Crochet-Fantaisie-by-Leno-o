import { CHARGE_KINDS, type ChargeKind, type DepositStatusValue, type RentalPaymentKindValue, type RentalPaymentStatusValue, type ReservationStatusValue } from './labels';

// Registre des paiements d'une réservation (CDC §3.5, §3.6, RM-22 à RM-25). Fonctions pures.
//
// RÈGLE CENTRALE (RM-22) : les statuts de paiement et de caution ne se saisissent JAMAIS à la main, ils se CALCULENT à partir des lignes.
// Une ligne saisie par erreur est annulée avec un motif, jamais supprimée (RM-24) : elle reste dans l'historique mais ne compte plus.
//
// Modèle des lignes (RM-23) :
//  - argent REÇU de la cliente : DOWN_PAYMENT, BALANCE, DEPOSIT_RECEIVED, EXTRA_CHARGE_PAID (complément quand les retenues dépassent la caution) ;
//  - argent RENDU : DEPOSIT_REFUNDED (caution), REFUND (location) ;
//  - CHARGES assessées au retour (LATE_PENALTY, DAMAGE_WITHHELD, CLEANING_WITHHELD, LOSS_COMPENSATION) : ce n'est pas un mouvement d'argent,
//    c'est ce que la cliente doit. Elles sont prises d'abord sur la caution ; le surplus éventuel est dû et se règle par EXTRA_CHARGE_PAID.
//
// RM-25 : la caution n'est pas un revenu. Chiffre d'affaires = acomptes + soldes + compléments + part des charges réellement retenue
// (au plus la caution reçue) − remboursements. Voir `revenueEvents`.

export interface LedgerLine {
  kind: RentalPaymentKindValue;
  /** Entier positif en FCFA (RM-01). */
  amount: number;
  /** Ligne annulée avec un motif : conservée pour l'historique, ignorée par tous les calculs. */
  voided: boolean;
}

export interface LedgerReservation {
  status: ReservationStatusValue;
  rentalTotal: number;
  /** Remise saisie à la main (RM-08). */
  discountAmount: number;
  /** null = frais de livraison « à confirmer » (RM-03) : jamais compté comme 0. */
  deliveryFee: number | null;
  /** Acompte demandé (calculé par le serveur à la demande). */
  downPayment: number;
  depositTotal: number;
  /** Décompte du retour validé par Leno'o (RM-30) : condition de la restitution de la caution. */
  settlementValidated?: boolean;
}

export interface LedgerSummary {
  rentalNet: number;
  rentalDue: number;
  deliveryFeeKnown: boolean;
  downPaymentReceived: number;
  balanceReceived: number;
  rentalReceived: number;
  rentalRefunded: number;
  rentalOutstanding: number;
  downPaymentOutstanding: number;

  depositReceived: number;
  depositRefunded: number;
  depositOutstanding: number;
  charges: Record<ChargeKind, number>;
  chargesTotal: number;
  /** Part des charges prise sur la caution : au plus la caution reçue. */
  chargesFromDeposit: number;
  extraPaid: number;
  /** Ce que la cliente doit encore après imputation sur la caution et compléments déjà payés. */
  owedByCustomer: number;
  /** Caution encore à rendre : reçue − charges imputées − déjà restituée. */
  depositRefundable: number;

  paymentStatus: RentalPaymentStatusValue;
  depositStatus: DepositStatusValue;
}

const sumOf = (lines: readonly LedgerLine[], kinds: readonly RentalPaymentKindValue[]): number =>
  lines.filter((line) => !line.voided && kinds.includes(line.kind)).reduce((total, line) => total + line.amount, 0);

/** Location après remise, jamais négative. */
export const netRental = (rentalTotal: number, discountAmount: number): number => Math.max(0, rentalTotal - discountAmount);

export function summarizeLedger(reservation: LedgerReservation, lines: readonly LedgerLine[]): LedgerSummary {
  const rentalNet = netRental(reservation.rentalTotal, reservation.discountAmount);
  const deliveryFeeKnown = reservation.deliveryFee !== null;
  const rentalDue = rentalNet + (reservation.deliveryFee ?? 0);

  const downPaymentReceived = sumOf(lines, ['DOWN_PAYMENT']);
  const balanceReceived = sumOf(lines, ['BALANCE']);
  const rentalReceived = downPaymentReceived + balanceReceived;
  const rentalRefunded = sumOf(lines, ['REFUND']);

  const depositReceived = sumOf(lines, ['DEPOSIT_RECEIVED']);
  const depositRefunded = sumOf(lines, ['DEPOSIT_REFUNDED']);
  const charges = Object.fromEntries(CHARGE_KINDS.map((kind) => [kind, sumOf(lines, [kind])])) as Record<ChargeKind, number>;
  const chargesTotal = CHARGE_KINDS.reduce((total, kind) => total + charges[kind], 0);
  const chargesFromDeposit = Math.min(chargesTotal, depositReceived);
  const extraPaid = sumOf(lines, ['EXTRA_CHARGE_PAID']);
  const owedByCustomer = Math.max(0, chargesTotal - depositReceived - extraPaid);
  const depositRefundable = Math.max(0, depositReceived - chargesFromDeposit - depositRefunded);

  const downPaymentOutstanding = Math.max(0, reservation.downPayment - rentalReceived);
  const rentalOutstanding = Math.max(0, rentalDue - rentalReceived);

  return {
    rentalNet,
    rentalDue,
    deliveryFeeKnown,
    downPaymentReceived,
    balanceReceived,
    rentalReceived,
    rentalRefunded,
    rentalOutstanding,
    downPaymentOutstanding,
    depositReceived,
    depositRefunded,
    depositOutstanding: Math.max(0, reservation.depositTotal - depositReceived),
    charges,
    chargesTotal,
    chargesFromDeposit,
    extraPaid,
    owedByCustomer,
    depositRefundable,
    paymentStatus: paymentStatusOf(reservation, { rentalReceived, rentalRefunded, rentalDue }),
    depositStatus: depositStatusOf(reservation, { depositReceived, depositRefunded, chargesTotal, chargesFromDeposit, depositRefundable }),
  };
}

function paymentStatusOf(reservation: LedgerReservation, figures: { rentalReceived: number; rentalRefunded: number; rentalDue: number }): RentalPaymentStatusValue {
  if (figures.rentalRefunded > 0) return 'PARTLY_REFUNDED';
  if (figures.rentalReceived >= figures.rentalDue) return 'PAID';
  if (figures.rentalReceived >= reservation.downPayment) return 'DOWN_PAYMENT_RECEIVED';
  return 'DOWN_PAYMENT_DUE';
}

/** La caution est « attendue » dès que la réservation est confirmée (RM-27) ; avant, elle n'est pas due. */
const DEPOSIT_DUE_STATUSES: readonly ReservationStatusValue[] = ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CLOSED'];

function depositStatusOf(
  reservation: LedgerReservation,
  figures: { depositReceived: number; depositRefunded: number; chargesTotal: number; chargesFromDeposit: number; depositRefundable: number },
): DepositStatusValue {
  const { depositReceived, depositRefunded, chargesFromDeposit, depositRefundable } = figures;
  if (depositReceived === 0) {
    // Sans caution reçue : « attendue » si une caution est demandée et que la réservation est confirmée, sinon « non due ».
    return reservation.depositTotal > 0 && DEPOSIT_DUE_STATUSES.includes(reservation.status) ? 'EXPECTED' : 'NOT_DUE';
  }
  const accounted = depositRefundable === 0 && (chargesFromDeposit > 0 || depositRefunded > 0);
  if (accounted) {
    if (chargesFromDeposit === 0) return 'REFUNDED';
    return chargesFromDeposit >= depositReceived ? 'FULLY_WITHHELD' : 'PARTLY_WITHHELD';
  }
  return depositReceived >= reservation.depositTotal ? 'RECEIVED' : 'EXPECTED';
}

// ---------------------------------------------------------------------------
// Saisie d'une ligne : ce qui est permis, et pourquoi pas (messages à dire à Leno'o)
// ---------------------------------------------------------------------------

export const MAX_PAYMENT_AMOUNT = 10_000_000;

export type PaymentCheck = { ok: true } | { ok: false; message: string };
const refuse = (message: string): PaymentCheck => ({ ok: false, message });

const PAYABLE_BEFORE_DELIVERY: readonly ReservationStatusValue[] = ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'];
const RENTAL_PAYABLE: readonly ReservationStatusValue[] = [...PAYABLE_BEFORE_DELIVERY, 'PICKED_UP'];
const DEPOSIT_PAYABLE: readonly ReservationStatusValue[] = ['CONFIRMED', 'IN_PRODUCTION', 'READY'];
const REFUNDABLE: readonly ReservationStatusValue[] = ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CANCELLED'];

const fcfa = (amount: number): string => `${new Intl.NumberFormat('fr-FR').format(amount).replace(/[\u202f\u00a0]/g, ' ')} FCFA`;

/**
 * Vérifie qu'une ligne saisie à la main est cohérente avec l'état de la réservation. Le serveur refuse ce que la saisie a pu rater
 * (un zéro de trop, un paiement sur une demande expirée) plutôt que de fausser les statuts calculés.
 */
export function checkManualPayment(reservation: LedgerReservation, summary: LedgerSummary, kind: RentalPaymentKindValue, amount: number): PaymentCheck {
  if (!Number.isInteger(amount) || amount <= 0) return refuse('Le montant doit être un nombre entier de FCFA, supérieur à 0.');
  if (amount > MAX_PAYMENT_AMOUNT) return refuse('Montant trop élevé : vérifie les zéros.');
  const { status } = reservation;

  switch (kind) {
    case 'DOWN_PAYMENT':
      if (!RENTAL_PAYABLE.includes(status)) return refuse('Cette réservation n’accepte plus de paiement (expirée, annulée ou terminée).');
      if (summary.downPaymentOutstanding === 0) return refuse('L’acompte est déjà reçu en entier : enregistre un solde.');
      if (amount > summary.downPaymentOutstanding) return refuse(`L’acompte restant est de ${fcfa(summary.downPaymentOutstanding)}. Enregistre le reste en solde.`);
      return { ok: true };
    case 'BALANCE':
      if (!RENTAL_PAYABLE.includes(status)) return refuse('Cette réservation n’accepte plus de paiement (expirée, annulée ou terminée).');
      if (summary.rentalOutstanding === 0) return refuse('La location est déjà soldée.');
      if (amount > summary.rentalOutstanding) return refuse(`Il reste ${fcfa(summary.rentalOutstanding)} à payer.`);
      return { ok: true };
    case 'DEPOSIT_RECEIVED':
      if (!DEPOSIT_PAYABLE.includes(status)) return refuse('La caution se reçoit une fois l’acompte reçu et avant la livraison (D-32).');
      if (summary.depositOutstanding === 0) return refuse('La caution est déjà reçue en entier.');
      if (amount > summary.depositOutstanding) return refuse(`Il reste ${fcfa(summary.depositOutstanding)} de caution à recevoir.`);
      return { ok: true };
    case 'EXTRA_CHARGE_PAID':
      if (status !== 'RETURNED') return refuse('Un complément se règle après le retour, une fois le décompte validé.');
      if (summary.owedByCustomer === 0) return refuse('La cliente ne doit rien de plus.');
      if (amount > summary.owedByCustomer) return refuse(`La cliente doit ${fcfa(summary.owedByCustomer)}.`);
      return { ok: true };
    case 'DEPOSIT_REFUNDED':
      if (status === 'RETURNED' && !reservation.settlementValidated) return refuse('Valide d’abord le décompte du retour : la caution se rend après contrôle de la robe (D-11).');
      if (status !== 'RETURNED' && status !== 'CANCELLED') return refuse('La caution se rend après le retour de la robe, ou à l’annulation.');
      if (summary.depositRefundable === 0) return refuse('Il n’y a plus de caution à rendre.');
      if (amount > summary.depositRefundable) return refuse(`Il reste ${fcfa(summary.depositRefundable)} de caution à rendre.`);
      return { ok: true };
    case 'REFUND': {
      if (!REFUNDABLE.includes(status)) return refuse('Aucun remboursement possible à ce stade.');
      const refundable = summary.rentalReceived - summary.rentalRefunded;
      if (refundable <= 0) return refuse('Aucun paiement de location à rembourser.');
      if (amount > refundable) return refuse(`Tu ne peux pas rembourser plus que ce qui a été reçu (${fcfa(refundable)}).`);
      return { ok: true };
    }
    default:
      return refuse('Ce type de ligne s’enregistre depuis le décompte du retour.');
  }
}

// ---------------------------------------------------------------------------
// Chiffre d'affaires (RM-25) : rejeu des lignes dans l'ordre du temps
// ---------------------------------------------------------------------------

export interface DatedLedgerLine extends LedgerLine {
  receivedAt: Date;
}

export interface RevenueEvent {
  at: Date;
  amount: number;
}

const REVENUE_IN: readonly RentalPaymentKindValue[] = ['DOWN_PAYMENT', 'BALANCE', 'EXTRA_CHARGE_PAID'];

/**
 * Évènements de chiffre d'affaires d'UNE réservation. La caution reçue n'en fait pas partie ; une charge (pénalité, retenue) n'en fait partie
 * que pour la part réellement retenue sur la caution (au plus la caution reçue) : le surplus dû n'est du chiffre d'affaires que quand il est payé
 * (EXTRA_CHARGE_PAID). Un remboursement de location retranche. Les lignes annulées sont ignorées.
 */
export function revenueEvents(lines: readonly DatedLedgerLine[]): RevenueEvent[] {
  const ordered = lines.filter((line) => !line.voided).sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime());
  const events: RevenueEvent[] = [];
  let deposit = 0;
  let charges = 0;
  for (const line of ordered) {
    if (REVENUE_IN.includes(line.kind)) {
      events.push({ at: line.receivedAt, amount: line.amount });
    } else if (line.kind === 'REFUND') {
      events.push({ at: line.receivedAt, amount: -line.amount });
    } else if (line.kind === 'DEPOSIT_RECEIVED') {
      const before = Math.min(charges, deposit);
      deposit += line.amount;
      const gained = Math.min(charges, deposit) - before;
      if (gained > 0) events.push({ at: line.receivedAt, amount: gained });
    } else if ((CHARGE_KINDS as readonly string[]).includes(line.kind)) {
      const before = Math.min(charges, deposit);
      charges += line.amount;
      const gained = Math.min(charges, deposit) - before;
      if (gained > 0) events.push({ at: line.receivedAt, amount: gained });
    }
  }
  return events;
}

/** Chiffre d'affaires d'une période [from, to[ : somme des évènements des réservations données. */
export function revenueBetween(reservations: ReadonlyArray<readonly DatedLedgerLine[]>, from: Date, to: Date): number {
  return reservations
    .flatMap((lines) => revenueEvents(lines))
    .filter((event) => event.at.getTime() >= from.getTime() && event.at.getTime() < to.getTime())
    .reduce((total, event) => total + event.amount, 0);
}
