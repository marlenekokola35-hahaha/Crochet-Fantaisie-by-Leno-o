// Libellés français des statuts et des types de paiement du back-office (CDC §3.5, RM-23). Les valeurs en base restent des enums anglais.
// Types seuls (pas d'import de @prisma/client) : ce module est aussi utilisé côté navigateur.

export const RESERVATION_STATUS_VALUES = ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CLOSED', 'EXPIRED', 'CANCELLED'] as const;
export type ReservationStatusValue = (typeof RESERVATION_STATUS_VALUES)[number];

/** D-38 : « retrait » désigne la remise de la robe, faite par livraison chez la cliente ; le statut s'appelle donc « Livrée ». */
export const RESERVATION_STATUS_LABELS: Record<ReservationStatusValue, string> = {
  REQUESTED: 'Demandée',
  CONFIRMED: 'Confirmée',
  IN_PRODUCTION: 'En confection',
  READY: 'Prête',
  PICKED_UP: 'Livrée',
  RETURNED: 'Rendue',
  CLOSED: 'Clôturée',
  EXPIRED: 'Expirée',
  CANCELLED: 'Annulée',
};

/** Classes de pastille du back-office (admin.css : badge-ok, badge-warn, badge-muted, badge-void). */
export const RESERVATION_STATUS_BADGES: Record<ReservationStatusValue, string> = {
  REQUESTED: 'badge-warn',
  CONFIRMED: 'badge-ok',
  IN_PRODUCTION: 'badge-ok',
  READY: 'badge-ok',
  PICKED_UP: 'badge-ok',
  RETURNED: 'badge-warn',
  CLOSED: 'badge-muted',
  EXPIRED: 'badge-void',
  CANCELLED: 'badge-void',
};

/** Statuts qui occupent encore le calendrier de la robe : tous sauf les sorties (expirée, annulée) et la clôture. */
export const LIVE_RESERVATION_STATUSES: readonly ReservationStatusValue[] = ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED'];
/** Statuts d'où la réservation ne bouge plus. */
export const FINAL_RESERVATION_STATUSES: readonly ReservationStatusValue[] = ['CLOSED', 'EXPIRED', 'CANCELLED'];

export type RentalPaymentStatusValue = 'DOWN_PAYMENT_DUE' | 'DOWN_PAYMENT_RECEIVED' | 'PAID' | 'PARTLY_REFUNDED';
export const PAYMENT_STATUS_LABELS: Record<RentalPaymentStatusValue, string> = {
  DOWN_PAYMENT_DUE: 'Acompte attendu',
  DOWN_PAYMENT_RECEIVED: 'Acompte reçu',
  PAID: 'Soldée',
  PARTLY_REFUNDED: 'Remboursée en partie',
};

export type DepositStatusValue = 'NOT_DUE' | 'EXPECTED' | 'RECEIVED' | 'REFUNDED' | 'PARTLY_WITHHELD' | 'FULLY_WITHHELD';
export const DEPOSIT_STATUS_LABELS: Record<DepositStatusValue, string> = {
  NOT_DUE: 'Non due',
  EXPECTED: 'Attendue',
  RECEIVED: 'Reçue',
  REFUNDED: 'Restituée',
  PARTLY_WITHHELD: 'Retenue en partie',
  FULLY_WITHHELD: 'Retenue en totalité',
};

export type RentalPaymentKindValue =
  | 'DOWN_PAYMENT'
  | 'BALANCE'
  | 'DEPOSIT_RECEIVED'
  | 'DEPOSIT_REFUNDED'
  | 'DAMAGE_WITHHELD'
  | 'CLEANING_WITHHELD'
  | 'LOSS_COMPENSATION'
  | 'LATE_PENALTY'
  | 'REFUND'
  | 'EXTRA_CHARGE_PAID';

export const PAYMENT_KIND_LABELS: Record<RentalPaymentKindValue, string> = {
  DOWN_PAYMENT: 'Acompte',
  BALANCE: 'Solde',
  DEPOSIT_RECEIVED: 'Caution reçue',
  DEPOSIT_REFUNDED: 'Caution restituée',
  DAMAGE_WITHHELD: 'Retenue dégâts',
  CLEANING_WITHHELD: 'Retenue entretien',
  LOSS_COMPENSATION: 'Perte (valeur due)',
  LATE_PENALTY: 'Pénalité de retard',
  REFUND: 'Remboursement',
  EXTRA_CHARGE_PAID: 'Complément payé',
};

/** Types qu'on saisit à la main depuis la fiche (paiement reçu, remboursement). Les retenues et pénalités passent par le décompte du retour. */
export const MANUAL_PAYMENT_KINDS = ['DOWN_PAYMENT', 'BALANCE', 'DEPOSIT_RECEIVED', 'EXTRA_CHARGE_PAID', 'DEPOSIT_REFUNDED', 'REFUND'] as const satisfies readonly RentalPaymentKindValue[];
export type ManualPaymentKind = (typeof MANUAL_PAYMENT_KINDS)[number];

/** Retenues et pénalités assessées au retour (RM-30, RM-31) : écrites par le décompte, jamais saisies une à une. */
export const CHARGE_KINDS = ['LATE_PENALTY', 'DAMAGE_WITHHELD', 'CLEANING_WITHHELD', 'LOSS_COMPENSATION'] as const satisfies readonly RentalPaymentKindValue[];
export type ChargeKind = (typeof CHARGE_KINDS)[number];

export type RentalPaymentMethodValue = 'WAVE' | 'ORANGE_MONEY' | 'MTN_MONEY' | 'MOOV_MONEY' | 'CASH' | 'OTHER' | 'SASPAY';
/** Moyens qu'on SAISIT à la main : « SasPay » n'en fait pas partie (un paiement en ligne s'inscrit seul, après vérification). */
export const PAYMENT_METHODS = ['WAVE', 'ORANGE_MONEY', 'MTN_MONEY', 'MOOV_MONEY', 'CASH', 'OTHER'] as const satisfies readonly RentalPaymentMethodValue[];
export type ManualRentalPaymentMethodValue = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABELS: Record<RentalPaymentMethodValue, string> = {
  WAVE: 'Wave',
  ORANGE_MONEY: 'Orange Money',
  MTN_MONEY: 'MTN Money',
  MOOV_MONEY: 'Moov Money',
  CASH: 'Espèces',
  OTHER: 'Autre',
  SASPAY: 'SasPay (en ligne)',
};

export type InspectionStageValue = 'DEPARTURE' | 'RETURN';
export const INSPECTION_STAGE_LABELS: Record<InspectionStageValue, string> = { DEPARTURE: 'Départ (livraison)', RETURN: 'Retour' };

export type InspectionOutcomeValue = 'GOOD' | 'DIRTY' | 'DAMAGE' | 'LOSS';
export const INSPECTION_OUTCOMES = ['GOOD', 'DIRTY', 'DAMAGE', 'LOSS'] as const satisfies readonly InspectionOutcomeValue[];
export const INSPECTION_OUTCOME_LABELS: Record<InspectionOutcomeValue, string> = {
  GOOD: 'Bon état',
  DIRTY: 'Rendue sale ou mal entretenue',
  DAMAGE: 'Dégâts réparables',
  LOSS: 'Perdue ou irréparable',
};
