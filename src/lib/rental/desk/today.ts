import { DAY_MS } from '../rules';

// Écran « Aujourd'hui » (CDC §7.1, §19.1) : bornes de dates et règles de classement. Bouaké est à UTC+0 toute l'année (CDC §9.4).

export interface DayRange {
  from: Date;
  to: Date;
}

export function todayRange(now: Date): DayRange {
  const from = new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
  return { from, to: new Date(from.getTime() + DAY_MS) };
}

/** Mois en cours [1er, 1er du mois suivant[ : sert au chiffre d'affaires du mois (hors caution, RM-25). */
export function monthRange(now: Date): DayRange {
  return { from: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), to: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)) };
}

/** Une robe livrée dont l'heure de retour est dépassée est « en retard » (RM-31). */
export const isReturnLate = (status: string, returnAt: Date, now: Date): boolean => status === 'PICKED_UP' && returnAt.getTime() < now.getTime();

/** La caution doit être rendue au plus tard 24 h après le retour et le contrôle (RM-62) : en retard si l'échéance est passée. */
export const isRefundOverdue = (dueAt: Date | null, refundable: number, now: Date): boolean => dueAt !== null && refundable > 0 && dueAt.getTime() < now.getTime();

/** Échéance de restitution de la caution : l'instant du retour + le délai des réglages. */
export const depositRefundDeadline = (returnedAt: Date, hours: number): Date => new Date(returnedAt.getTime() + hours * 3_600_000);
