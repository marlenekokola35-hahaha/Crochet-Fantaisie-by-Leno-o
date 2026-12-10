import { HOUR_MS, type RentalSettings } from './rules';
import { depositDueAt as computeDepositDueAt } from './policy';
import { computeAmounts, eventRentalPrice, type Amounts } from './pricing';

// Devis d'une demande de réservation (RM-02, RM-05, RM-06, RM-18, RM-27). Fonctions pures : le serveur recalcule TOUT à partir de la
// base, ce module sert aussi à l'estimation affichée avant l'envoi. Les robes d'une demande portent les mêmes dates (P-08).

export interface QuoteDress {
  price24h: number | null;
  pricePerExtraDay: number | null;
  depositAmount: number | null;
}

export type QuoteProblem = 'PRICE_MISSING' | 'EXTRA_DAY_PRICE_MISSING' | 'DEPOSIT_MISSING';

export type LineRental = { ok: true; rental: number; deposit: number } | { ok: false; reason: QuoteProblem };

/**
 * Montant d'une robe pour `slots` tranches de 24 h (RM-06). Un tarif non renseigné n'est jamais deviné ni compté comme 0 (RM-03) :
 * la ligne est refusée. Une caution non renseignée l'est aussi : une robe ne se remet jamais sans caution (D-32), 0 FCFA doit être saisi.
 */
export function priceLine(dress: QuoteDress, slots: number): LineRental {
  if (dress.price24h === null) return { ok: false, reason: 'PRICE_MISSING' };
  if (slots > 1 && dress.pricePerExtraDay === null) return { ok: false, reason: 'EXTRA_DAY_PRICE_MISSING' };
  if (dress.depositAmount === null) return { ok: false, reason: 'DEPOSIT_MISSING' };
  const rental = eventRentalPrice({ price24h: dress.price24h, priceExtra24h: dress.pricePerExtraDay ?? dress.price24h }, slots);
  return { ok: true, rental, deposit: dress.depositAmount };
}

export interface ReservationQuoteLine {
  rentalAmount: number;
  depositAmount: number;
}

export type ReservationQuoteResult =
  | {
      ok: true;
      lines: ReservationQuoteLine[];
      amounts: Amounts;
      /** Échéance de la caution (RM-27), ramenée à « maintenant » si le calcul tombe dans le passé (demande faite moins de 14 jours avant). */
      depositDueAt: Date;
      /** Fin de l'occupation de la robe tant que l'acompte n'est pas reçu (RM-13). */
      holdUntil: Date;
    }
  | { ok: false; reason: QuoteProblem; lineIndex: number };

export function buildQuote(input: { dresses: readonly QuoteDress[]; slots: number; pickupAt: Date; now: Date; settings: RentalSettings }): ReservationQuoteResult {
  const { dresses, slots, pickupAt, now, settings } = input;
  const lines: ReservationQuoteLine[] = [];
  for (const [lineIndex, dress] of dresses.entries()) {
    const priced = priceLine(dress, slots);
    if (!priced.ok) return { ok: false, reason: priced.reason, lineIndex };
    lines.push({ rentalAmount: priced.rental, depositAmount: priced.deposit });
  }
  const rental = lines.reduce((sum, line) => sum + line.rentalAmount, 0);
  const deposit = lines.reduce((sum, line) => sum + line.depositAmount, 0);
  const amounts = computeAmounts({ rental, deposit }, settings);
  const dueAt = computeDepositDueAt(pickupAt, 'AVAILABLE', settings);
  return {
    ok: true,
    lines,
    amounts,
    depositDueAt: dueAt.getTime() > now.getTime() ? dueAt : now,
    holdUntil: new Date(now.getTime() + settings.holdHours * HOUR_MS),
  };
}
