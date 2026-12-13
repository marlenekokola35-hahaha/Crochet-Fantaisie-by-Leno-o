import { NEWSLETTER_STATUS_LABELS } from '@/lib/constants/newsletter';
import type { SubscriberRow } from '@/server/services/newsletter.service';

const BADGES = { PENDING: 'badge-warn', CONFIRMED: 'badge-ok', UNSUBSCRIBED: 'badge-muted' } as const;
const day = (value: Date) => value.toLocaleDateString('fr-FR');

/** Les dernières inscriptions : adresse, statut et date du consentement. Les données personnelles ne sortent de cet écran que par l'export CSV (propriétaire). */
export function SubscribersList({ rows, total }: { rows: SubscriberRow[]; total: number }) {
  if (rows.length === 0) return <p className="help-text">Personne ne s’est encore inscrit.</p>;
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Adresse</th>
              <th scope="col">Statut</th>
              <th scope="col">Consentement</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.email}</td>
                <td>
                  <span className={`badge ${BADGES[row.status]}`}>{NEWSLETTER_STATUS_LABELS[row.status]}</span>
                </td>
                <td>{day(row.consentAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > rows.length && <p className="help-text">{rows.length} dernières inscriptions affichées sur {total}. L’export CSV contient tout.</p>}
    </>
  );
}
