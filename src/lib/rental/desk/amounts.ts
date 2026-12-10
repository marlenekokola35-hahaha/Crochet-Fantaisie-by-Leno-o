import { DAY_MS } from '../rules';

// Montants d'une réservation après remise (RM-01, RM-08). Entiers en FCFA, arrondi à l'entier le plus proche.

/** Pourcentage d'un montant entier, arrondi à l'entier le plus proche (la règle d'arrondi est à confirmer avec Leno'o). */
export const percentOf = (amount: number, percent: number): number => Math.round((amount * percent) / 100);

/**
 * Répartit une remise sur les lignes, au prorata de leur montant de location : la somme des parts nettes est EXACTEMENT la location nette
 * (le reste d'arrondi va à la dernière ligne). Sert à imputer la location sur une robe perdue (D-33) et à répartir l'acompte (RM-28).
 */
export function netLineRentals(lineAmounts: readonly number[], discountAmount: number): number[] {
  const total = lineAmounts.reduce((sum, amount) => sum + amount, 0);
  const net = Math.max(0, total - discountAmount);
  if (total === 0 || lineAmounts.length === 0) return lineAmounts.map(() => 0);
  const shares = lineAmounts.map((amount) => Math.floor((amount * net) / total));
  const assigned = shares.reduce((sum, share) => sum + share, 0);
  const lastIndex = shares.length - 1;
  shares[lastIndex] = (shares[lastIndex] as number) + (net - assigned);
  return shares;
}

export interface DiscountCheck {
  ok: boolean;
  message?: string;
}

/** Remise saisie à la main (RM-08) : montant entier entre 0 et la location, avec un motif dès qu'elle est positive. */
export function checkDiscount(rentalTotal: number, discountAmount: number, reason: string | null): DiscountCheck {
  if (!Number.isInteger(discountAmount) || discountAmount < 0) return { ok: false, message: 'La remise doit être un nombre entier de FCFA, 0 ou plus.' };
  if (discountAmount > rentalTotal) return { ok: false, message: 'La remise ne peut pas dépasser le montant de la location.' };
  if (discountAmount > 0 && !reason?.trim()) return { ok: false, message: 'Indique le motif de la remise (offre première cliente, fidélité, photographe partenaire…).' };
  return { ok: true };
}

/** Tranches de 24 h commencées entre deux instants (au moins 1). */
export const slotsBetween = (from: Date, to: Date): number => Math.max(1, Math.ceil((to.getTime() - from.getTime()) / DAY_MS));
