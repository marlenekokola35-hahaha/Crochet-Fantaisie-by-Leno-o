'use client';

import { clickDayLabel } from './availability-calendar-labels';
import { isInSelection, monthWeeks, stateOfDay, type CalendarContext, type Selection, type ViewedDay } from '@/lib/rental/calendar';
import { formatMonth } from '@/lib/rental/format';
import { startOfDay } from '@/lib/rental/availability';

const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'] as const;

interface AvailabilityCalendarProps {
  context: CalendarContext;
  selection: Selection;
  viewed: ViewedDay;
  year: number;
  monthIndex: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onMonthChange: (delta: -1 | 1) => void;
  onDayClick: (day: Date) => void;
}

/**
 * Calendrier d'une robe (RM-14, RM-48) : libre, occupé ou trop proche, jamais de détail sur l'occupation. L'état passe par le texte
 * et la forme (barré, encadré) en plus de la couleur ; chaque jour est un bouton nommé (« 27 novembre, occupé »).
 * Le retrait et le retour de la sélection sont encadrés, les jours entre les deux teintés.
 */
export function AvailabilityCalendar({ context, selection, viewed, year, monthIndex, canGoPrev, canGoNext, onMonthChange, onDayClick }: AvailabilityCalendarProps) {
  const weeks = monthWeeks(year, monthIndex);
  const title = formatMonth(new Date(Date.UTC(year, monthIndex, 1)));
  const startTime = selection.startDay ? startOfDay(selection.startDay).getTime() : null;
  const viewedTime = viewed ? viewed.day.getTime() : null;

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => onMonthChange(-1)} disabled={!canGoPrev} aria-label="Mois précédent">
          ‹
        </button>
        <p className="cal-title" aria-live="polite">
          {title}
        </p>
        <button type="button" className="cal-nav" onClick={() => onMonthChange(1)} disabled={!canGoNext} aria-label="Mois suivant">
          ›
        </button>
      </div>

      <table className="cal-grid" aria-label={`Disponibilités en ${title}`}>
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((day, dayIndex) => {
                if (!day) return <td key={dayIndex} className="cal-cell is-empty" />;
                const state = stateOfDay(day, context);
                const time = day.getTime();
                const isStart = startTime !== null && time === startTime;
                const inRange = isInSelection(day, selection);
                const isViewed = viewedTime !== null && time === viewedTime;
                const classes = ['cal-day', state === 'FREE' ? 'is-free' : state === 'OCCUPIED' ? 'is-occupied' : 'is-soon', inRange ? 'is-in-range' : '', isStart ? 'is-start' : '', isViewed ? 'is-viewed' : '']
                  .filter(Boolean)
                  .join(' ');
                return (
                  <td key={dayIndex} className="cal-cell">
                    <button type="button" className={classes} onClick={() => onDayClick(day)} aria-pressed={inRange} aria-label={clickDayLabel(day, state, inRange, isStart)}>
                      {day.getUTCDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="cal-legend" aria-label="Légende">
        <li><span className="cal-key is-free" aria-hidden="true" /> Libre</li>
        <li><span className="cal-key is-occupied" aria-hidden="true" /> Occupé</li>
        <li><span className="cal-key is-soon" aria-hidden="true" /> Trop proche</li>
      </ul>
    </div>
  );
}
