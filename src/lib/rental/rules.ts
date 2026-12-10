// Règles de location (CDC §3) : réglages par défaut et constantes de temps.
// Tous les montants sont des ENTIERS en FCFA (RM-01). Les heures sont en UTC : Abidjan et Bouaké sont à UTC+0 toute l'année
// (pas d'heure d'été), donc un « jour » du calendrier est un jour UTC.

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

/** Réglages modifiables par Leno'o (StoreSettings, CDC §9.2). */
export interface RentalSettings {
  /** Acompte en % du total de la location (D-?? : 50). */
  downPaymentPercent: number;
  /** Part de l'acompte restituée en cas d'annulation d'une robe disponible (RM-28 : 25). */
  cancelRefundPercent: number;
  /** Pénalité de retard par jour entamé, en % de la caution (P-02 : 10). */
  latePenaltyPercent: number;
  /** Délai minimum entre la demande et le retrait, en jours : robe disponible (RM-12 : 7) et robe à confectionner (30). */
  minLeadDaysAvailable: number;
  minLeadDaysCustom: number;
  /** Échéance de la caution avant le retrait, en jours (RM-27 : 14 et 30). */
  depositDueDaysAvailable: number;
  depositDueDaysCustom: number;
  /** Durée pendant laquelle une demande non confirmée occupe la robe (RM-13 : 48 h). */
  holdHours: number;
  /** Battement entre le retour et la remise en location (RM-09, RM-49 : 24 h par défaut ; réglable par exemplaire). */
  bufferHours: number;
  /** Commande de création (RM-52, D-40) : avance en % du prix ; le reste se règle avant la livraison. */
  creationAdvancePercent: number;
}

export const DEFAULT_RENTAL_SETTINGS: RentalSettings = {
  downPaymentPercent: 50,
  cancelRefundPercent: 25,
  latePenaltyPercent: 10,
  minLeadDaysAvailable: 7,
  minLeadDaysCustom: 30,
  depositDueDaysAvailable: 14,
  depositDueDaysCustom: 30,
  holdHours: 48,
  bufferHours: 24,
  creationAdvancePercent: 50,
};

/** Une ligne est une robe « Disponible » (exemplaire existant) ou « Sur mesure » pour la location (RM-19). */
export type LineKind = 'AVAILABLE' | 'MADE_TO_MEASURE';

export const isWholeFcfa = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;
