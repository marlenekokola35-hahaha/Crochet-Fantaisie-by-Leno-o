import { formatShortDay } from '@/lib/rental/format';
import type { DayState } from '@/lib/rental/availability';

/** Nom accessible d'un jour du calendrier : « 27 novembre, occupé », « 29 novembre, libre, retrait choisi »… */
export function clickDayLabel(day: Date, state: DayState, selected: boolean, isStart: boolean): string {
  const stateText = state === 'FREE' ? 'libre' : state === 'OCCUPIED' ? 'occupé' : 'trop proche pour une réservation';
  const choice = isStart ? ', retrait choisi' : selected ? ', dans la période choisie' : '';
  return `${formatShortDay(day)}, ${stateText}${choice}`;
}
