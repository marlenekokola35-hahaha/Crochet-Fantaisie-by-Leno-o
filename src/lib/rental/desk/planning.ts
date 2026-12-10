import { DAY_MS } from '../rules';
import { startOfDay } from '../availability';

// Planning du back-office (CDC §7.1, §19.2, RM-11) : exemplaires en lignes, jours en colonnes. Fonctions pures, sans React.
// Bouaké est à UTC+0 toute l'année (CDC §9.4) : un « jour » est un jour UTC.

export const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** « 2027-02 » → { year: 2027, monthIndex: 1 } ; null si le paramètre est invalide (l'écran retombe alors sur le mois courant). */
export function parseMonth(value: string | undefined): { year: number; monthIndex: number } | null {
  const match = value ? MONTH_PATTERN.exec(value) : null;
  if (!match) return null;
  const year = Number(match[1]);
  return year >= 2000 && year <= 2100 ? { year, monthIndex: Number(match[2]) - 1 } : null;
}

export const monthKey = (year: number, monthIndex: number): string => `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const date = new Date(Date.UTC(year, monthIndex + delta, 1));
  return { year: date.getUTCFullYear(), monthIndex: date.getUTCMonth() };
}

export const daysInMonth = (year: number, monthIndex: number): number => new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

export interface PlanningOccupation {
  id: string;
  variantId: string;
  startsAt: Date;
  /** Retour + battement. */
  blockedUntil: Date;
  type: 'RESERVATION' | 'BLOCK';
  reservationId: string | null;
  reservationReference: string | null;
  reservationStatus: string | null;
  reason: string | null;
}

export type CellState = 'FREE' | 'PARTIAL' | 'FULL';

export interface PlanningCell {
  day: number;
  state: CellState;
  type: 'RESERVATION' | 'BLOCK' | null;
  /** Occupation qui couvre le plus du jour : c'est elle que la case ouvre. */
  occupationId: string | null;
}

export interface PlanningRow {
  variantId: string;
  cells: PlanningCell[];
}

/**
 * Case d'un jour : « pleine » si une occupation couvre tout le jour, « partielle » si elle n'en couvre qu'une partie (la remise en disponibilité
 * se fait en cours de journée, RM-49 : robe rendue le 28 à 10 h, battement jusqu'au 29 à 10 h → le 29 est partiel), « libre » sinon.
 */
export function cellFor(dayStart: Date, occupations: readonly PlanningOccupation[]): Omit<PlanningCell, 'day'> {
  const from = dayStart.getTime();
  const to = from + DAY_MS;
  let best: { occupation: PlanningOccupation; covered: number } | null = null;
  for (const occupation of occupations) {
    const covered = Math.min(to, occupation.blockedUntil.getTime()) - Math.max(from, occupation.startsAt.getTime());
    if (covered > 0 && (!best || covered > best.covered)) best = { occupation, covered };
  }
  if (!best) return { state: 'FREE', type: null, occupationId: null };
  // Une occupation qui couvre tout le jour, ou plusieurs qui se succèdent sans trou : « pleine ».
  const total = occupations.reduce((sum, occupation) => sum + Math.max(0, Math.min(to, occupation.blockedUntil.getTime()) - Math.max(from, occupation.startsAt.getTime())), 0);
  return { state: total >= DAY_MS ? 'FULL' : 'PARTIAL', type: best.occupation.type, occupationId: best.occupation.id };
}

export function buildPlanning(input: { year: number; monthIndex: number; variantIds: readonly string[]; occupations: readonly PlanningOccupation[] }): PlanningRow[] {
  const count = daysInMonth(input.year, input.monthIndex);
  const monthStart = Date.UTC(input.year, input.monthIndex, 1);
  const monthEnd = monthStart + count * DAY_MS;
  const relevant = input.occupations.filter((occupation) => occupation.startsAt.getTime() < monthEnd && occupation.blockedUntil.getTime() > monthStart);
  return input.variantIds.map((variantId) => {
    const own = relevant.filter((occupation) => occupation.variantId === variantId);
    return {
      variantId,
      cells: Array.from({ length: count }, (_, index) => ({ day: index + 1, ...cellFor(new Date(monthStart + index * DAY_MS), own) })),
    };
  });
}

// ---------------------------------------------------------------------------
// Blocages manuels (RM-11)
// ---------------------------------------------------------------------------

export const BLOCK_REASONS = ['MAINTENANCE', 'TOUCH_UP', 'PRODUCTION', 'PERSONAL', 'OTHER'] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];
export const BLOCK_REASON_LABELS: Record<BlockReason, string> = {
  MAINTENANCE: 'Entretien',
  TOUCH_UP: 'Retouche',
  PRODUCTION: 'Confection',
  PERSONAL: 'Usage personnel',
  OTHER: 'Autre',
};

/** Durée maximale d'un blocage : un blocage oublié ne doit pas fermer une robe pour des mois. */
export const MAX_BLOCK_DAYS = 90;

/** Du premier jour à 00:00 jusqu'au lendemain du dernier jour à 00:00 : les deux jours choisis sont inclus. */
export function blockWindow(startDay: Date, endDay: Date): { startsAt: Date; blockedUntil: Date } | null {
  const start = startOfDay(startDay);
  const end = startOfDay(endDay);
  if (end.getTime() < start.getTime()) return null;
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (days > MAX_BLOCK_DAYS) return null;
  return { startsAt: start, blockedUntil: new Date(end.getTime() + DAY_MS) };
}
