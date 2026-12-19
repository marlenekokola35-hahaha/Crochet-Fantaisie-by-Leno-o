import type { Metadata } from 'next';
import Link from 'next/link';
import { FeedbackManager, type FeedbackItem } from '@/components/admin/FeedbackManager';
import { StarsText } from '@/components/admin/StarsText';
import { formatAbidjanDateTime } from '@/lib/analytics/classify';
import { FEEDBACK_ADMIN_PATH, FEEDBACK_MIN_RATINGS_TO_SHOW, FEEDBACK_STATUSES, type FeedbackStatus } from '@/lib/constants/feedback';
import { requireAdminPage } from '@/server/auth/guards';
import { feedbackStats, listFeedback } from '@/server/services/feedback.service';

export const metadata: Metadata = { title: 'Retours clients' };
export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: { statut?: string; basses?: string; page?: string };
}

const FILTERS: Array<{ label: string; statut?: FeedbackStatus; basses?: boolean }> = [
  { label: 'Tous' },
  { label: 'Nouveaux', statut: 'NEW' },
  { label: 'Lus', statut: 'SEEN' },
  { label: 'Traités', statut: 'TREATED' },
  { label: 'Notes basses', basses: true },
];

function href(params: { statut?: string; basses?: boolean; page?: number }): string {
  const query = new URLSearchParams();
  if (params.statut) query.set('statut', params.statut);
  if (params.basses) query.set('basses', '1');
  if (params.page && params.page > 1) query.set('page', String(params.page));
  const text = query.toString();
  return text ? `${FEEDBACK_ADMIN_PATH}?${text}` : FEEDBACK_ADMIN_PATH;
}

const decimal = (value: number) => value.toString().replace('.', ',');

/** Retours des clientes : notes, remarques, demandes de réponse et accords d'affichage sur le site. */
export default async function FeedbackPage({ searchParams }: PageProps) {
  await requireAdminPage();
  const status = (FEEDBACK_STATUSES as readonly string[]).includes(searchParams.statut ?? '') ? (searchParams.statut as FeedbackStatus) : undefined;
  const lowOnly = searchParams.basses === '1';
  const page = Math.max(1, Number.parseInt(searchParams.page ?? '1', 10) || 1);
  const [{ items, total, pageSize }, stats] = await Promise.all([listFeedback({ status, lowOnly, page }), feedbackStats()]);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const rows: FeedbackItem[] = items.map((item) => ({
    id: item.id,
    siteRating: item.siteRating,
    serviceRating: item.serviceRating,
    topics: item.topics,
    message: item.message,
    wantsReply: item.wantsReply,
    contactEmail: item.contactEmail,
    contactPhone: item.contactPhone,
    contactPurged: item.contactPurgedAt !== null,
    publishConsent: item.publishConsent,
    firstName: item.firstName,
    isPublished: item.isPublished,
    verified: item.reservationId !== null,
    status: item.status,
    receivedAt: formatAbidjanDateTime(item.createdAt),
  }));

  return (
    <main>
      <div className="page-head">
        <h1>Retours clients</h1>
      </div>

      <section className="card feedback-stats" aria-label="Résumé des notes">
        <p>
          <strong>{stats.total}</strong> avis · site{' '}
          {stats.siteAverage !== null ? (
            <>
              <strong>{decimal(stats.siteAverage)}</strong> / 5
            </>
          ) : (
            '—'
          )}
          {stats.serviceAverage !== null && (
            <>
              {' '}
              · service <strong>{decimal(stats.serviceAverage)}</strong> / 5 ({stats.serviceCount})
            </>
          )}
        </p>
        <ul className="plain-list feedback-distribution" aria-label="Répartition des notes du site">
          {[5, 4, 3, 2, 1].map((value) => (
            <li key={value}>
              <StarsText value={value} label="Note" /> <span>{stats.distribution[value] ?? 0}</span>
            </li>
          ))}
        </ul>
        <p className="help-text">
          Les étoiles et la moyenne ne s’affichent sur l’accueil qu’à partir de {FEEDBACK_MIN_RATINGS_TO_SHOW} avis. Une citation n’y apparaît que si la cliente a donné son accord et que vous cliquez sur « Afficher sur le site ».
        </p>
      </section>

      <nav aria-label="Filtrer les retours" className="filter-links">
        {FILTERS.map((filter) => {
          const active = filter.basses ? lowOnly : !lowOnly && filter.statut === status;
          return (
            <Link key={filter.label} href={href({ statut: filter.statut, basses: filter.basses })} aria-current={active ? 'page' : undefined}>
              {filter.label}
            </Link>
          );
        })}
      </nav>

      <FeedbackManager items={rows} />

      {pages > 1 && (
        <nav aria-label="Pages" className="filter-links">
          {page > 1 && <Link href={href({ statut: status, basses: lowOnly, page: page - 1 })}>← Plus récents</Link>}
          <span aria-current="page">
            Page {page} sur {pages}
          </span>
          {page < pages && <Link href={href({ statut: status, basses: lowOnly, page: page + 1 })}>Plus anciens →</Link>}
        </nav>
      )}
    </main>
  );
}
