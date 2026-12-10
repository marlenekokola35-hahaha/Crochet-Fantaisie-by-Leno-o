import { DEFAULT_RENTAL_SETTINGS } from '../rules';
import { percentOf } from './amounts';

// Réglages de la location (CDC §7.1 « Paramètres », §9.2 `StoreSettings`, étape 7). Métadonnées et fonctions PURES, partagées par l'écran,
// le schéma zod et le service : une seule source pour les bornes, les libellés et les valeurs par défaut (leçon 7.3, pas de doublon).
// Les valeurs par défaut viennent du moteur (`DEFAULT_RENTAL_SETTINGS`) ; seul le délai de restitution de la caution, qui n'en fait pas partie,
// est repris du schéma Prisma (24 h, RM-62).

export const RENTAL_SETTING_KEYS = [
  'downPaymentPercent',
  'cancelRefundPercent',
  'latePenaltyPercent',
  'creationAdvancePercent',
  'minLeadDaysAvailable',
  'minLeadDaysCustom',
  'depositDueDaysAvailable',
  'depositDueDaysCustom',
  'holdHours',
  'depositRefundHours',
] as const;
export type RentalSettingKey = (typeof RENTAL_SETTING_KEYS)[number];
export type RentalSettingValues = Record<RentalSettingKey, number>;

/** Délai maximal de restitution de la caution après le retour et le contrôle (RM-62, P-10) : même valeur que le défaut du schéma Prisma. */
export const DEFAULT_DEPOSIT_REFUND_HOURS = 24;

export const RENTAL_SETTINGS_DEFAULTS: RentalSettingValues = {
  downPaymentPercent: DEFAULT_RENTAL_SETTINGS.downPaymentPercent,
  cancelRefundPercent: DEFAULT_RENTAL_SETTINGS.cancelRefundPercent,
  latePenaltyPercent: DEFAULT_RENTAL_SETTINGS.latePenaltyPercent,
  creationAdvancePercent: DEFAULT_RENTAL_SETTINGS.creationAdvancePercent,
  minLeadDaysAvailable: DEFAULT_RENTAL_SETTINGS.minLeadDaysAvailable,
  minLeadDaysCustom: DEFAULT_RENTAL_SETTINGS.minLeadDaysCustom,
  depositDueDaysAvailable: DEFAULT_RENTAL_SETTINGS.depositDueDaysAvailable,
  depositDueDaysCustom: DEFAULT_RENTAL_SETTINGS.depositDueDaysCustom,
  holdHours: DEFAULT_RENTAL_SETTINGS.holdHours,
  depositRefundHours: DEFAULT_DEPOSIT_REFUND_HOURS,
};

export type RentalSettingUnit = 'percent' | 'days' | 'hours';
export const RENTAL_SETTING_UNIT_LABELS: Record<RentalSettingUnit, string> = { percent: '%', days: 'jours', hours: 'heures' };

export type RentalSettingGroupId = 'amounts' | 'lead' | 'holds';

export interface RentalSettingField {
  key: RentalSettingKey;
  group: RentalSettingGroupId;
  label: string;
  unit: RentalSettingUnit;
  min: number;
  max: number;
  help: string;
}

export const RENTAL_SETTING_GROUPS: ReadonlyArray<{ id: RentalSettingGroupId; title: string; intro: string }> = [
  { id: 'amounts', title: 'Montants', intro: 'Les pourcentages appliqués aux locations et aux commandes de création.' },
  { id: 'lead', title: 'Délais avant la location', intro: 'Combien de temps avant la livraison une demande est acceptée, et quand la caution est attendue.' },
  { id: 'holds', title: 'Demandes et caution', intro: 'Combien de temps une demande non payée garde la robe, et sous quel délai la caution est rendue.' },
];

export const RENTAL_SETTING_FIELDS: readonly RentalSettingField[] = [
  { key: 'downPaymentPercent', group: 'amounts', label: 'Acompte à la réservation', unit: 'percent', min: 1, max: 100, help: 'Part de la location à verser pour confirmer une demande. 100 % = paiement intégral dès la réservation.' },
  { key: 'cancelRefundPercent', group: 'amounts', label: 'Part de l’acompte rendue à l’annulation', unit: 'percent', min: 0, max: 100, help: 'À l’annulation d’une robe disponible : la caution reçue est rendue, plus cette part de l’acompte. Une robe en confection ne rend que la caution.' },
  { key: 'latePenaltyPercent', group: 'amounts', label: 'Pénalité par jour de retard', unit: 'percent', min: 0, max: 100, help: 'Calculée sur la caution de la robe (jamais sur le prix de location). Chaque tranche de 24 h commencée après l’heure prévue compte pour un jour.' },
  { key: 'creationAdvancePercent', group: 'amounts', label: 'Avance d’une commande de création', unit: 'percent', min: 1, max: 100, help: 'Part du prix à verser pour valider une commande de création. Le reste se règle avant la livraison.' },
  { key: 'minLeadDaysAvailable', group: 'lead', label: 'Délai minimum — robe disponible', unit: 'days', min: 0, max: 365, help: 'Nombre de jours entre la demande et la livraison d’une robe déjà en stock.' },
  { key: 'minLeadDaysCustom', group: 'lead', label: 'Délai minimum — robe sur mesure', unit: 'days', min: 0, max: 365, help: 'Nombre de jours entre la demande et la livraison d’une robe à confectionner.' },
  { key: 'depositDueDaysAvailable', group: 'lead', label: 'Caution attendue avant la livraison — robe disponible', unit: 'days', min: 0, max: 365, help: 'La caution est attendue ce nombre de jours avant la livraison. La robe n’est jamais remise sans caution reçue.' },
  { key: 'depositDueDaysCustom', group: 'lead', label: 'Caution attendue avant la livraison — robe sur mesure', unit: 'days', min: 0, max: 365, help: 'Même règle pour une robe à confectionner.' },
  { key: 'holdHours', group: 'holds', label: 'Durée de blocage d’une demande non payée', unit: 'hours', min: 1, max: 168, help: 'Une demande sans acompte garde la robe ce nombre d’heures, puis elle expire et les dates se libèrent.' },
  { key: 'depositRefundHours', group: 'holds', label: 'Délai pour rendre la caution', unit: 'hours', min: 1, max: 168, help: 'Au plus tard ce nombre d’heures après le retour de la robe. Une alerte apparaît dans « Aujourd’hui » quand l’échéance est dépassée.' },
];

/** Valeurs d'un enregistrement (ou d'une saisie) réduites aux dix réglages, dans l'ordre. */
export function pickRentalSettings(source: Partial<Record<RentalSettingKey, number | null | undefined>>): RentalSettingValues {
  const picked = { ...RENTAL_SETTINGS_DEFAULTS };
  for (const key of RENTAL_SETTING_KEYS) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) picked[key] = value;
  }
  return picked;
}

export interface RentalSettingChange {
  key: RentalSettingKey;
  from: number;
  to: number;
}

/** Réglages qui changent entre deux états : sert à n'écrire que ce qui bouge et à journaliser avant / après. */
export function diffRentalSettings(before: RentalSettingValues, after: RentalSettingValues): RentalSettingChange[] {
  return RENTAL_SETTING_KEYS.filter((key) => before[key] !== after[key]).map((key) => ({ key, from: before[key], to: after[key] }));
}

/** Exemple concret affiché sous le réglage : ce que coûte un jour de retard pour une caution donnée (même arrondi que le décompte du retour). */
export function lateFeeExample(values: Pick<RentalSettingValues, 'latePenaltyPercent'>, deposit: number = 40_000): { deposit: number; perDay: number } {
  return { deposit, perDay: percentOf(deposit, values.latePenaltyPercent) };
}

/** « 48 h » → « 2 jours » ; « 36 h » → « 1 jour et 12 h » ; « 5 h » → « 5 h ». */
export function describeHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return '';
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  if (days === 0) return `${rest} h`;
  const daysText = `${days} jour${days > 1 ? 's' : ''}`;
  return rest === 0 ? daysText : `${daysText} et ${rest} h`;
}
