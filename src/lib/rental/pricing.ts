import { DAY_MS, HOUR_MS, type RentalSettings } from './rules';

// Tarifs et montants (CDC §3.1, §3.2). Le serveur recalcule TOUT à partir de la base (RM-02) : ces fonctions sont pures
// et servent aussi au navigateur pour l'estimation affichée.

/** Nombre de tranches de 24 h entamées entre le retrait et le retour (RM-06). Au moins 1 ; un retour avant le retrait est refusé. */
export function rentalSlots(pickupAt: Date, returnAt: Date): number {
  const span = returnAt.getTime() - pickupAt.getTime();
  if (!Number.isFinite(span) || span <= 0) throw new RangeError('Le retour doit être après le retrait.');
  return Math.ceil(span / DAY_MS);
}

/** Retour prévu pour un nombre donné de tranches de 24 h à partir du retrait. */
export function plannedReturn(pickupAt: Date, slots: number): Date {
  if (!Number.isInteger(slots) || slots < 1) throw new RangeError('Au moins une tranche de 24 h.');
  return new Date(pickupAt.getTime() + slots * DAY_MS);
}

export interface EventRates {
  /** Prix pour 24 h. */
  price24h: number;
  /** Prix de chaque tranche de 24 h supplémentaire. */
  priceExtra24h: number;
}

/** Location événement (RM-06) : 24 h = prix de base ; chaque tranche commencée au-delà = prix par 24 h supplémentaire. */
export function eventRentalPrice(rates: EventRates, slots: number): number {
  if (!Number.isInteger(slots) || slots < 1) throw new RangeError('Au moins une tranche de 24 h.');
  return rates.price24h + (slots - 1) * rates.priceExtra24h;
}

export interface PhotographerRates {
  /** Forfait shooting. */
  shootingFlat: number;
  /** Forfait demi-journée. */
  halfDayFlat: number;
  /** Heure supplémentaire au-delà du forfait choisi. */
  extraHour: number;
}

export type PhotographerFormula = 'SHOOTING' | 'HALF_DAY';

/** Location photographe (RM-07) : forfait choisi, plus l'heure supplémentaire au-delà. */
export function photographerRentalPrice(rates: PhotographerRates, formula: PhotographerFormula, extraHours = 0): number {
  if (!Number.isInteger(extraHours) || extraHours < 0) throw new RangeError('Heures supplémentaires invalides.');
  const flat = formula === 'SHOOTING' ? rates.shootingFlat : rates.halfDayFlat;
  return flat + extraHours * rates.extraHour;
}

export interface Amounts {
  /** Location avant remise. */
  rental: number;
  /** Remise saisie à la main par Leno'o (RM-08), jamais supérieure à la location. */
  discount: number;
  /** Total de la location après remise. */
  total: number;
  /** Acompte exigé pour confirmer. */
  downPayment: number;
  /** Solde à régler au plus tard au retrait (P-01). */
  balance: number;
  /** Caution : n'est pas un revenu (RM-25). */
  deposit: number;
}

/** Montants d'une réservation (RM-02). L'acompte est arrondi au franc ; le solde est le reste, donc acompte + solde = total. */
export function computeAmounts(input: { rental: number; discount?: number; deposit: number }, settings: Pick<RentalSettings, 'downPaymentPercent'>): Amounts {
  const { rental, deposit } = input;
  const discount = Math.min(input.discount ?? 0, rental);
  for (const [name, value] of [['rental', rental], ['discount', discount], ['deposit', deposit]] as const) {
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`Montant invalide : ${name}.`);
  }
  const total = rental - discount;
  const downPayment = Math.round((total * settings.downPaymentPercent) / 100);
  return { rental, discount, total, downPayment, balance: total - downPayment, deposit };
}

/** Commande de création (RM-52, D-40) : avance de 50 %, solde avant la livraison. Avance arrondie au franc ; avance + solde = total. */
export function creationAmounts(input: { total: number }, settings: Pick<RentalSettings, 'creationAdvancePercent'>): { total: number; advance: number; balance: number } {
  if (!Number.isSafeInteger(input.total) || input.total < 0) throw new RangeError('Montant invalide : total.');
  const advance = Math.round((input.total * settings.creationAdvancePercent) / 100);
  return { total: input.total, advance, balance: input.total - advance };
}

/** Durée d'une heure en millisecondes (réexport utile aux appelants qui comparent des heures de retrait). */
export const ONE_HOUR_MS = HOUR_MS;
