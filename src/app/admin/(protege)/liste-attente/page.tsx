import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/admin/EmptyState';
import { formatDay } from '@/lib/admin-format';
import { ADMIN_HOME_PATH } from '@/lib/constants/auth';
import { ADMIN_WAITLIST_EXPORT_PATH } from '@/lib/constants/waitlist';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { requireAdminPage } from '@/server/auth/guards';
import { listWaitlist } from '@/server/services/waitlist.service';

export const metadata: Metadata = { title: 'Liste d’attente' };
export const dynamic = 'force-dynamic';

/** Inscrites au teaser (CDC §7.1). Réservée à la propriétaire : la liste contient des numéros de téléphone. */
export default async function WaitlistPage() {
  const admin = await requireAdminPage();
  if (admin.role !== 'OWNER') {
    return (
      <main>
        <div className="page-head">
          <h1>Liste d’attente</h1>
        </div>
        <p>Cette page est réservée au compte propriétaire.</p>
        <p>
          <Link href={ADMIN_HOME_PATH}>Retour au tableau de bord</Link>
        </p>
      </main>
    );
  }

  const { total, rows } = await listWaitlist();
  const pending = rows.filter((row) => !row.notifiedAt).length;

  return (
    <main>
      <div className="page-head">
        <h1>Liste d’attente</h1>
        <span className="help-text">
          {total} inscrite{total > 1 ? 's' : ''} · {pending} à prévenir
        </span>
      </div>

      <div className="toolbar">
        <span />
        {total > 0 && (
          <a className="btn btn-quiet" href={ADMIN_WAITLIST_EXPORT_PATH} download>
            Exporter en CSV
          </a>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Aucune inscrite pour le moment" description="Les personnes qui laissent leur prénom et leur numéro sur la page d’accueil apparaissent ici." />
      ) : (
        <ul className="order-list">
          {rows.map((row) => (
            <li key={row.id} className="order-row">
              <span className="order-row-head">
                <strong>{row.firstName}</strong>
                <span className="help-text">{formatPhoneDisplay(row.phone)}</span>
              </span>
              <span className="order-row-meta">
                <span className="help-text">Inscrite le {formatDay(row.createdAt)}</span>
                <span className="help-text">{row.notifiedAt ? `Prévenue le ${formatDay(row.notifiedAt)}` : 'À prévenir'}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
