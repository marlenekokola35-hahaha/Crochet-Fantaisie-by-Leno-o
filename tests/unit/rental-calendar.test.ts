import { describe, expect, it } from 'vitest';
import { occupationFor, type Occupation } from '@/lib/rental/availability';
import { clickDay, daysBetween, EMPTY_SELECTION, isInSelection, monthWeeks, pickupInstant, selectionEndDay, stateOfDay, type CalendarContext } from '@/lib/rental/calendar';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);
const day = (md: string) => at(`${md}T00:00`);
const BUFFER = 24;
// Louée du 27 au 28 à 10 h (libre le 29 à 10 h) ; réservée aussi à partir du 1er décembre à 10 h.
const rented = occupationFor(at('11-27T10:00'), at('11-28T10:00'), BUFFER);
const booked = occupationFor(at('12-01T10:00'), at('12-02T10:00'), BUFFER);
const context = (occupations: Occupation[]): CalendarContext => ({ occupations, bufferHours: BUFFER, earliestDay: day('11-01'), now: at('11-01T08:00') });

describe('grille du mois', () => {
  it('novembre 2026 : commence un dimanche, six semaines, lundi en premier', () => {
    const weeks = monthWeeks(2026, 10);
    expect(weeks).toHaveLength(6);
    expect(weeks[0].filter((cell) => cell === null).length).toBe(6);
    expect(weeks[0][6]).toEqual(day('11-01'));
    expect(weeks[4][0]).toEqual(day('11-23'));
    expect(weeks[5][0]).toEqual(day('11-30'));
  });

  it('chaque semaine a 7 cases', () => {
    for (const week of monthWeeks(2026, 11)) expect(week).toHaveLength(7);
  });
});

describe('sélection des dates (RM-48)', () => {
  const ctx = context([rented]);

  it('un jour libre démarre une location de 24 h ; le retour tombe le lendemain', () => {
    const { selection, viewed } = clickDay(EMPTY_SELECTION, day('11-29'), ctx);
    expect(viewed).toBe(null);
    expect(selection.slots).toBe(1);
    expect(selectionEndDay(selection)).toEqual(day('11-30'));
  });

  it('un clic sur un jour plus tard allonge la durée', () => {
    const first = clickDay(EMPTY_SELECTION, day('11-29'), ctx).selection;
    const second = clickDay(first, day('12-02'), ctx).selection;
    expect(second.slots).toBe(3);
    expect(isInSelection(day('12-01'), second)).toBe(true);
    expect(isInSelection(day('12-03'), second)).toBe(false);
  });

  it('le jour 29 propose le retrait à 10 h (heure de fin du battement, RM-49)', () => {
    expect(pickupInstant(day('11-29'), ctx)).toEqual(at('11-29T10:00'));
  });

  it('un jour occupé ne se sélectionne pas : il est « consulté » (état Réservé, RM-51)', () => {
    const result = clickDay(EMPTY_SELECTION, day('11-27'), ctx);
    expect(result.selection).toEqual(EMPTY_SELECTION);
    expect(result.viewed).toEqual({ day: day('11-27'), state: 'OCCUPIED' });
  });

  it('un jour trop proche (délai minimum) est consulté, pas sélectionné', () => {
    const near: CalendarContext = { ...ctx, earliestDay: day('11-27') };
    expect(clickDay(EMPTY_SELECTION, day('11-26'), near).viewed).toEqual({ day: day('11-26'), state: 'TOO_SOON' });
  });
});

describe('réservations planifiées (RM-50)', () => {
  const ctx = context([rented, booked]);

  it('à partir du 29, le retour ne peut pas dépasser le 30 : le battement doit tenir avant le 1er', () => {
    const start = clickDay(EMPTY_SELECTION, day('11-29'), ctx).selection;
    const tooLong = clickDay(start, day('12-01'), ctx);
    expect(tooLong.selection).toEqual(start);
    expect(tooLong.viewed).toEqual({ day: day('12-01'), state: 'OCCUPIED' });
    expect(stateOfDay(day('11-30'), ctx)).toBe('OCCUPIED');
  });

  it('un jour libre au-delà repart d’une nouvelle sélection', () => {
    const start = clickDay(EMPTY_SELECTION, day('11-29'), ctx).selection;
    const next = clickDay(start, day('12-05'), ctx).selection;
    expect(next.startDay).toEqual(day('12-05'));
    expect(next.slots).toBe(1);
  });
});

describe('jours', () => {
  it('daysBetween compte des jours calendaires', () => {
    expect(daysBetween(at('11-29T23:00'), at('12-01T01:00'))).toBe(2);
  });
});
