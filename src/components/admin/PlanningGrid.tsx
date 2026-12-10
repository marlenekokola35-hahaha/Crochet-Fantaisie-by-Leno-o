'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { reservationAdminPath } from '@/lib/constants/reservation-admin';
import { shortDateTime } from '@/lib/rental/desk/display';
import { RESERVATION_STATUS_LABELS, type ReservationStatusValue } from '@/lib/rental/desk/labels';
import type { PlanningView } from '@/lib/rental/desk/views';

/**
 * Planning du mois (CDC §7.1, §19.2) : une ligne par exemplaire, une colonne par jour. Le défilement est horizontal sur téléphone, le nom de
 * l'exemplaire reste visible. Une case pleine est occupée toute la journée ; une case partielle l'est en partie (livraison, ou remise en
 * disponibilité après le battement, RM-49). Toucher une case occupée ouvre la réservation, ou propose de libérer le blocage.
 */
export function PlanningGrid({ planning }: { planning: PlanningView }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const occupation = selected ? planning.occupations[selected] : undefined;

  async function release(id: string) {
    setPending(true);
    setError(null);
    const result = await adminApi.blocks.release(id);
    setPending(false);
    if (!result.ok) return setError(result.error.message);
    setSelected(null);
    router.refresh();
  }

  if (planning.rows.length === 0) return <p className="help-text">Aucun exemplaire proposé à la location : crée une robe pour la voir dans le planning.</p>;

  return (
    <div>
      <div className="planning-scroll" role="region" aria-label={`Planning de ${planning.label}`} tabIndex={0}>
        <table className="planning">
          <thead>
            <tr>
              <th scope="col" className="planning-name">
                Exemplaire
              </th>
              {planning.days.map((day) => (
                <th key={day.day} scope="col" className={`planning-day${day.weekend ? ' is-weekend' : ''}${day.today ? ' is-today' : ''}`}>
                  <span aria-hidden="true">{day.letter}</span>
                  <span>{day.day}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {planning.rows.map((row) => (
              <tr key={row.variantId} className={row.active ? undefined : 'is-inactive'}>
                <th scope="row" className="planning-name">
                  {row.productName}
                  <span className="help-text">
                    {row.productReference ? `${row.productReference} · ` : ''}
                    {row.size ? `taille ${row.size}` : ''}
                    {row.active ? '' : ' · en confection'}
                  </span>
                </th>
                {row.cells.map((cell) => {
                  const known = cell.occupationId ? planning.occupations[cell.occupationId] : undefined;
                  const label = known ? `${row.productName}, le ${cell.day} : ${known.type === 'BLOCK' ? 'bloqué' : `réservé ${known.reference ?? ''}`}` : undefined;
                  return (
                    <td key={cell.day} className={`planning-cell is-${cell.state.toLowerCase()}${cell.type ? ` is-${cell.type.toLowerCase()}` : ''}${cell.occupationId && cell.occupationId === selected ? ' is-selected' : ''}`}>
                      {cell.occupationId ? (
                        <button type="button" aria-label={label} aria-pressed={cell.occupationId === selected} onClick={() => setSelected(cell.occupationId === selected ? null : cell.occupationId)} />
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="planning-legend badge-row" aria-label="Légende">
        <li className="badge badge-outline">Libre</li>
        <li className="badge badge-warn">Réservée</li>
        <li className="badge badge-solid">Bloquée</li>
        <li className="help-text">Case à moitié colorée : occupée une partie de la journée (livraison, ou fin du battement).</li>
      </ul>

      {occupation && (
        <section className="card" aria-live="polite" aria-label="Détail de la case choisie">
          {occupation.type === 'RESERVATION' && occupation.reservationId ? (
            <>
              <h3>Réservation {occupation.reference}</h3>
              <p className="help-text">
                Occupée du {shortDateTime(occupation.startsAt)} au {shortDateTime(occupation.blockedUntil)} (battement compris)
                {occupation.status ? ` · ${RESERVATION_STATUS_LABELS[occupation.status as ReservationStatusValue] ?? occupation.status}` : ''}.
              </p>
              <Link className="btn btn-small" href={reservationAdminPath(occupation.reservationId)}>
                Ouvrir la réservation
              </Link>
            </>
          ) : (
            <>
              <h3>Blocage manuel</h3>
              <p className="help-text">
                {occupation.reason ?? 'Sans motif'} · du {shortDateTime(occupation.startsAt)} au {shortDateTime(occupation.blockedUntil)}.
              </p>
              {error && (
                <p className="alert-error" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn btn-quiet btn-small" disabled={pending} onClick={() => release(occupation.id)}>
                {pending ? 'Libération…' : 'Libérer ces dates'}
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}
