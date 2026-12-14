import { TrashBar, TrashRow } from '@/components/admin/Trash';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPager } from '@/components/admin/AdminPager';
import { EmptyState } from '@/components/admin/EmptyState';
import { ADMIN_EXPORTS_PATH, ADMIN_RESERVATIONS_PATH, RESERVATION_FILTERS, RESERVATION_FILTER_LABELS, reservationAdminPath, type ReservationFilterKey } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { shortDateTime } from '@/lib/rental/desk/display';
import { DEPOSIT_STATUS_LABELS, PAYMENT_STATUS_LABELS, RESERVATION_STATUS_BADGES, RESERVATION_STATUS_LABELS } from '@/lib/rental/desk/labels';
import { requireAdminPage } from '@/server/auth/guards';
import { isStaffOnly } from '@/server/services/rental-access';
import { listAdminReservations } from '@/server/services/reservations-admin.service';

export const metadata: Metadata = { title: 'Réservations' };
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: { statut?: string | string[]; q?: string | string[]; page?: string | string[] };
}

const isFilter = (value: string | undefined): value is ReservationFilterKey => value !== undefined && (Object.keys(RESERVATION_FILTERS) as string[]).includes(value);

export default async function ReservationsPage({ searchParams }: Props) {
  const admin = await requireAdminPage();
  const statut = typeof searchParams.statut === 'string' ? searchParams.statut : undefined;
  const filter = isFilter(statut) ? statut : undefined;
  const query = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 80) : '';
  const pageParam = typeof searchParams.page === 'string' ? Number.parseInt(searchParams.page, 10) : 1;

  const list = await listAdminReservations({ filter, query, page: Number.isFinite(pageParam) ? pageParam : 1 });
  const hasFilter = Boolean(filter || query);

  const params = (extra: Record<string, string>): string => {
    const search = new URLSearchParams();
    if (filter) search.set('statut', filter);
    if (query) search.set('q', query);
    for (const [key, value] of Object.entries(extra)) search.set(key, value);
    const text = search.toString();
    return text ? `${ADMIN_RESERVATIONS_PATH}?${text}` : ADMIN_RESERVATIONS_PATH;
  };
  const filters = [
    { label: 'Toutes', href: query ? `${ADMIN_RESERVATIONS_PATH}?q=${encodeURIComponent(query)}` : ADMIN_RESERVATIONS_PATH, active: !filter },
    ...(Object.keys(RESERVATION_FILTERS) as ReservationFilterKey[]).map((key) => ({
      label: RESERVATION_FILTER_LABELS[key],
      href: `${ADMIN_RESERVATIONS_PATH}?statut=${key}${query ? `&q=${encodeURIComponent(query)}` : ''}`,
      active: filter === key,
    })),
  ];

  return (
    <main>
      <div className="page-head">
        <h1>Réservations</h1>
        {/* Export Excel et PDF (D-25) : données personnelles, réservé à la propriétaire. */}
        {!isStaffOnly(admin) && (
          <Link className="btn btn-quiet" href={ADMIN_EXPORTS_PATH}>
            Exporter
          </Link>
        )}
      </div>

      <div className="toolbar">
        <nav aria-label="Filtrer par étape" className="filter-links">
          {filters.map((entry) => (
            <Link key={entry.label} href={entry.href} aria-current={entry.active ? 'page' : undefined}>
              {entry.label}
            </Link>
          ))}
        </nav>
        <form action={ADMIN_RESERVATIONS_PATH} method="get" role="search" className="search-form">
          {filter && <input type="hidden" name="statut" value={filter} />}
          <label className="visually-hidden" htmlFor="q">
            Rechercher une réservation
          </label>
          <input id="q" name="q" type="search" defaultValue={query} placeholder="Référence, nom, téléphone, robe" maxLength={80} />
          <button className="btn btn-quiet" type="submit">
            Chercher
          </button>
        </form>
      </div>

      {list.rows.length === 0 ? (
        hasFilter ? (
          <EmptyState title="Aucune réservation ne correspond" description="Essaie un autre mot ou retire le filtre." action={{ href: ADMIN_RESERVATIONS_PATH, label: 'Voir toutes les réservations' }} />
        ) : (
          <EmptyState title="Aucune réservation pour le moment" description="Les demandes faites sur le site apparaîtront ici, avec l’acompte attendu." />
        )
      ) : (
        <>
          <>
          <TrashBar kind="reservation" />
          <ul className="order-list">
            {list.rows.map((row) => (
              <li key={row.id}>
                <TrashRow kind="reservation" id={row.id} />
                <Link href={reservationAdminPath(row.id)} className="order-row">
                  <span className="order-row-head">
                    <strong>{row.customerName}</strong>
                    <span className="help-text">
                      {row.dresses} · {row.reference}
                    </span>
                  </span>
                  <span className="order-row-meta">
                    <span className="badge-row">
                      <span className={`badge ${RESERVATION_STATUS_BADGES[row.status]}`}>{RESERVATION_STATUS_LABELS[row.status]}</span>
                      {row.late && <span className="badge badge-warn">En retard</span>}
                    </span>
                    <span className="money">{formatFcfa(row.rentalTotal)}</span>
                  </span>
                  <span className="help-text">
                    Livraison {shortDateTime(row.pickupAt)} · retour {shortDateTime(row.returnAt)} · {PAYMENT_STATUS_LABELS[row.paymentStatus]} · caution {DEPOSIT_STATUS_LABELS[row.depositStatus].toLowerCase()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          </>
          <AdminPager page={list.page} pages={list.pages} total={list.total} noun="réservation" hrefFor={(page) => params({ page: String(page) })} />
        </>
      )}
    </main>
  );
}
