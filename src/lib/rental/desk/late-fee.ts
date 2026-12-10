import { DAY_MS } from '../rules';
import { percentOf } from './amounts';

// Pénalité de retard de retour (CDC D-17, RM-31, §24). RÈGLE LA PLUS RÉCENTE : 10 % PAR JOUR, calculés sur le montant de la CAUTION
// et non sur le prix de location (l'ancienne proposition P-02 est remplacée).
//
// ❓ À confirmer avec Leno'o (CDC §14.1-2, §20.1) : la convention de « jour » et l'arrondi. Aucune tolérance n'est codée : aucun délai de grâce
// n'est confirmé. Par défaut, chaque tranche de 24 h COMMENCÉE après l'heure de retour prévue compte pour un jour (même convention que
// la durée de location, RM-06). La pénalité est PROPOSÉE ; Leno'o la valide ou la corrige avant qu'elle soit enregistrée.
// La pénalité d'un retard de PAIEMENT du solde n'est volontairement pas codée : taux, base et déclenchement ne sont pas précisés.

export interface LateFee {
  /** Nombre de jours de retard (tranches de 24 h commencées). */
  days: number;
  /** Pénalité d'un jour : pourcentage de la caution. */
  perDay: number;
  amount: number;
}

/** Jours de retard : 0 si la robe revient à l'heure prévue ou avant ; sinon chaque tranche de 24 h commencée compte. */
export function lateDays(plannedReturnAt: Date, returnedAt: Date): number {
  const delay = returnedAt.getTime() - plannedReturnAt.getTime();
  return delay > 0 ? Math.ceil(delay / DAY_MS) : 0;
}

export function computeLateFee(input: { plannedReturnAt: Date; returnedAt: Date; depositTotal: number; percentPerDay: number }): LateFee {
  const days = lateDays(input.plannedReturnAt, input.returnedAt);
  const perDay = percentOf(input.depositTotal, input.percentPerDay);
  return { days, perDay, amount: days * perDay };
}
