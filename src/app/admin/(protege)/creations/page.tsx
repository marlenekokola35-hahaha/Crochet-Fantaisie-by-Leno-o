import { TrashBar, TrashRow } from '@/components/admin/Trash';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPager } from '@/components/admin/AdminPager';
import { EmptyState } from '@/components/admin/EmptyState';
import { ADMIN_CREATIONS_PATH, creationAdminPath } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { shortDateTime } from '@/lib/rental/desk/display';
import { CREATION_STATUS_BADGES, CREATION_STATUS_LABELS, type CreationStatusValue } from '@/lib/rental/desk/creation';
import { requireAdminPage } from '@/server/auth/guards';
import { listCreationOrders } from '@/server/services/creations.service';

export const metadata: Metadata = { title: 'Créations' };
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: { statut?: string | string[]; page?: string | string[] };
}

export default async function CreationsPage({ searchParams }: Props) {
  await requireAdminPage();
  const open = searchParams.statut === 'en-cours';
  const pageParam = typeof searchParams.page === 'string' ? Number.parseInt(searchParams.page, 10) : 1;
  const list = await listCreationOrders({ open, page: Number.isFinite(pageParam) ? pageParam : 1 });

  return (
    <main>
      <div className="page-head">
        <h1>Créations</h1>
        <Link className="btn" href={`${ADMIN_CREATIONS_PATH}/nouvelle`}>
          Nouvelle commande
        </Link>
      </div>
      <p className="help-text">Les robes confectionnées sur commande : avance, confection, vidéo, solde, livraison. Sans calendrier ni caution.</p>
      <nav aria-label="Filtrer" className="filter-links" style={{ marginBottom: '1rem' }}>
        <Link href={ADMIN_CREATIONS_PATH} aria-current={open ? undefined : 'page'}>
          Toutes
        </Link>
        <Link href={`${ADMIN_CREATIONS_PATH}?statut=en-cours`} aria-current={open ? 'page' : undefined}>
          En cours
        </Link>
      </nav>

      {list.rows.length === 0 ? (
        <EmptyState title="Aucune commande de création" description="Quand une cliente commande une robe sur mesure, enregistre sa commande ici pour suivre l’avance, la confection et le solde." action={{ href: `${ADMIN_CREATIONS_PATH}/nouvelle`, label: 'Enregistrer une commande' }} />
      ) : (
        <>
          <>
          <TrashBar kind="creation" />
          <ul className="order-list">
            {list.rows.map((row) => (
              <li key={row.id}>
                <TrashRow kind="creation" id={row.id} />
                <Link href={creationAdminPath(row.id)} className="order-row">
                  <span className="order-row-head">
                    <strong>{row.customerName}</strong>
                    <span className="help-text">
                      {row.title} · {row.reference}
                    </span>
                  </span>
                  <span className="order-row-meta">
                    <span className={`badge ${CREATION_STATUS_BADGES[row.status as CreationStatusValue]}`}>{CREATION_STATUS_LABELS[row.status as CreationStatusValue]}</span>
                    <span className="money">{formatFcfa(row.totalAmount)}</span>
                  </span>
                  <span className="help-text">
                    Reçu {formatFcfa(row.received)} sur {formatFcfa(row.totalAmount)}
                    {row.promisedAt ? ` · promise le ${shortDateTime(row.promisedAt)}` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          </>
          <AdminPager page={list.page} pages={list.pages} total={list.total} noun="commande" hrefFor={(page) => `${ADMIN_CREATIONS_PATH}?${open ? 'statut=en-cours&' : ''}page=${page}`} />
        </>
      )}
    </main>
  );
}
