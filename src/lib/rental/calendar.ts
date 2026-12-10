import { DAY_MS } from './rules';
import { dayState, firstBookableInstant, liveOccupations, maxSlotsFrom, startOfDay, type DayState, type Occupation } from './availability';

// Calendrier interactif de la fiche robe (CDC §3.3, RM-48 à RM-51) : logique pure, sans React, donc testable.
// Le composant ne fait que dessiner ces états et relayer les clics.

export interface CalendarContext {
  /** Occupations de l'exemplaire (taille) affiché. Les demandes expirées sont ignorées (RM-13). */
  occupations: readonly Occupation[];
  bufferHours: number;
  /** Premier jour de retrait possible (délai minimum, RM-12). */
  earliestDay: Date;
  now: Date;
  /** Durée maximale proposée, en tranches de 24 h. */
  capSlots?: number;
}

/** Retrait le jour `startDay`, `slots` tranches de 24 h : le retour tombe le jour `startDay + slots`. */
export interface Selection {
  startDay: Date | null;
  slots: number;
}

export const EMPTY_SELECTION: Selection = { startDay: null, slots: 0 };

/** Jour consulté mais non sélectionnable : le composant montre alors l'état « Réservé » (RM-51). */
export type ViewedDay = { day: Date; state: Exclude<DayState, 'FREE'> } | null;

export const DEFAULT_CAP_SLOTS = 30;

export const daysBetween = (from: Date, to: Date): number => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);

/** Semaines d'un mois, lundi en premier ; `null` = case vide avant le 1er ou après le dernier jour. `monthIndex` : 0 = janvier. */
export function monthWeeks(year: number, monthIndex: number): (Date | null)[][] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: (Date | null)[] = [...Array<null>(offset).fill(null), ...Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, monthIndex, index + 1)))];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

/** Premier instant de retrait proposé le jour `day` (ex. 10 h le jour de la remise en disponibilité, RM-49), ou null. */
export function pickupInstant(day: Date, context: CalendarContext): Date | null {
  return firstBookableInstant(day, liveOccupations(context.occupations, context.now), context.bufferHours);
}

export function stateOfDay(day: Date, context: CalendarContext): DayState {
  return dayState(day, liveOccupations(context.occupations, context.now), context.earliestDay, context.bufferHours);
}

/**
 * Clic sur un jour. 1) Un jour de retour possible après un retrait choisi fixe la durée ; il n'a pas besoin d'être « libre » :
 * le jour du retour est souvent le jour d'une autre réservation, seul compte le battement (RM-50). 2) Un jour libre démarre une
 * nouvelle sélection de 24 h. 3) Sinon la sélection ne change pas et le jour est « consulté » : le composant affiche « Réservé » (RM-51).
 */
export function clickDay(selection: Selection, day: Date, context: CalendarContext): { selection: Selection; viewed: ViewedDay } {
  const target = startOfDay(day);
  const live = liveOccupations(context.occupations, context.now);

  if (selection.startDay) {
    const length = daysBetween(selection.startDay, target);
    if (length >= 1) {
      const pickup = firstBookableInstant(selection.startDay, live, context.bufferHours);
      if (pickup && length <= maxSlotsFrom(pickup, live, context.bufferHours, context.now, context.capSlots ?? DEFAULT_CAP_SLOTS)) {
        return { selection: { startDay: selection.startDay, slots: length }, viewed: null };
      }
    }
  }

  const state = dayState(target, live, context.earliestDay, context.bufferHours);
  if (state === 'FREE') return { selection: { startDay: target, slots: 1 }, viewed: null };
  return { selection, viewed: { day: target, state } };
}

/**
 * La sélection est-elle encore possible ? Après un rechargement des disponibilités (une autre cliente a réservé entre-temps, ou la nôtre vient
 * d'être enregistrée), le jour choisi ou la durée peuvent ne plus tenir : la fiche vide alors la sélection plutôt que d'en proposer une fausse.
 */
export function isSelectionValid(selection: Selection, context: CalendarContext): boolean {
  if (!selection.startDay) return true;
  const live = liveOccupations(context.occupations, context.now);
  if (dayState(selection.startDay, live, context.earliestDay, context.bufferHours) !== 'FREE') return false;
  const pickup = firstBookableInstant(selection.startDay, live, context.bufferHours);
  return pickup !== null && selection.slots <= maxSlotsFrom(pickup, live, context.bufferHours, context.now, context.capSlots ?? DEFAULT_CAP_SLOTS);
}

/** Jour du retour prévu (`startDay + slots`), ou null sans sélection. */
export function selectionEndDay(selection: Selection): Date | null {
  return selection.startDay ? new Date(startOfDay(selection.startDay).getTime() + selection.slots * DAY_MS) : null;
}

/** Le jour appartient à la sélection (retrait et retour compris). */
export function isInSelection(day: Date, selection: Selection): boolean {
  const end = selectionEndDay(selection);
  if (!selection.startDay || !end) return false;
  const time = startOfDay(day).getTime();
  return time >= startOfDay(selection.startDay).getTime() && time <= end.getTime();
}
