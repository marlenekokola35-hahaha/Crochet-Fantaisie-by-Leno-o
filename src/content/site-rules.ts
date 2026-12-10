import { percentOf } from '@/lib/rental/desk/amounts';
import type { RentalSettingValues } from '@/lib/rental/desk/settings';

// Règles affichées sur les pages publiques (étape 8). Les pourcentages et les délais viennent des RÉGLAGES de la location (étape 7) :
// quand Leno'o en change un, les pages « Comment ça marche », « FAQ » et « Conditions de location » changent avec lui, sans retoucher un texte.
// Les montants qui ne sont PAS des réglages (fourchette de caution, frais de livraison) sont les dernières précisions de la cliente (CDC §20) ;
// ils sont écrits ici une seule fois.

export interface SiteRules {
  downPaymentPercent: number;
  cancelRefundPercent: number;
  latePenaltyPercent: number;
  creationAdvancePercent: number;
  holdHours: number;
  depositRefundHours: number;
}

export const siteRulesFrom = (values: RentalSettingValues): SiteRules => ({
  downPaymentPercent: values.downPaymentPercent,
  cancelRefundPercent: values.cancelRefundPercent,
  latePenaltyPercent: values.latePenaltyPercent,
  creationAdvancePercent: values.creationAdvancePercent,
  holdHours: values.holdHours,
  depositRefundHours: values.depositRefundHours,
});

/** Caution : « entre 30 000 et 50 000 FCFA selon la robe » (CDC §20). Le montant exact est sur la fiche de chaque robe. */
export const DEPOSIT_RANGE = { min: 30_000, max: 50_000 } as const;
/** Livraison à Bouaké : « 500 à 1 000 FCFA selon le quartier » (CDC §20) ; Leno'o confirme le montant avant la livraison. */
export const DELIVERY_FEE_RANGE = { min: 500, max: 1_000 } as const;
/** Caution prise en exemple pour chiffrer un jour de retard. */
export const LATE_EXAMPLE_DEPOSIT = 40_000;

const NBSP = '\u00a0';
const NUMBER = new Intl.NumberFormat('fr-FR');

/** « 30 000 FCFA » avec une espace insécable : le prix ne se coupe pas en fin de ligne. */
export const fcfa = (amount: number): string => `${NUMBER.format(amount).replace(/[\s\u202f]/g, NBSP)}${NBSP}FCFA`;
/** « 50 % » avec une espace insécable. */
export const percent = (value: number): string => `${value}${NBSP}%`;
/** « 48 h » avec une espace insécable : les durées restent en heures, comme dans le contrat. */
export const hours = (value: number): string => `${value}${NBSP}h`;

/** Part du solde d'une commande de création : le reste à régler avant la livraison (D-40). */
export const creationBalancePercent = (rules: Pick<SiteRules, 'creationAdvancePercent'>): number => 100 - rules.creationAdvancePercent;

/** Ce que coûte un jour de retard pour une caution donnée : même calcul que le décompte du retour (`percentOf`, arrondi à l'entier le plus proche). */
export const lateFeePerDay = (rules: Pick<SiteRules, 'latePenaltyPercent'>, deposit: number = LATE_EXAMPLE_DEPOSIT): number => percentOf(deposit, rules.latePenaltyPercent);

export const depositRange = (): string => `entre ${fcfa(DEPOSIT_RANGE.min)} et ${fcfa(DEPOSIT_RANGE.max)}`;
export const deliveryFeeRange = (): string => `de ${fcfa(DELIVERY_FEE_RANGE.min)} à ${fcfa(DELIVERY_FEE_RANGE.max)}`;
