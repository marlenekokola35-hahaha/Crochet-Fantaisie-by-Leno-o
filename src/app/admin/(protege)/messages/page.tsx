import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/admin/EmptyState';
import { ADMIN_MESSAGES_PATH, MESSAGE_FILTER_PARAMS, MESSAGE_SOURCE_LABELS, MESSAGE_STATUS_LABELS, adminMessagePath, isSuspectNote, type MessageFilterKey } from '@/lib/constants/messages';
import { shortDateTime } from '@/lib/rental/desk/display';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { requireAdminPage } from '@/server/auth/guards';
import { countContactMessagesByStatus, listContactMessages } from '@/server/services/contact-messages.service';

export const metadata: Metadata = { title: 'Messages' };
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: { statut?: string | string[]; q?: string | string[] };
}

const FILTER_LABELS: Record<MessageFilterKey, string> = { nouveau: 'Nouveaux', lu: 'Lus', traite: 'Traités' };
const isFilter = (value: string | undefined): value is MessageFilterKey => value !== undefined && value in MESSAGE_FILTER_PARAMS;
const excerpt = (text: string) => (text.length > 140 ? `${text.slice(0, 140).trimEnd()}…` : text);

/** Messages des clientes : formulaire de contact aujourd'hui, boutons WhatsApp et panier ensuite. */
export default async function MessagesPage({ searchParams }: Props) {
  await requireAdminPage();
  const statut = typeof searchParams.statut === 'string' ? searchParams.statut : undefined;
  const filter = isFilter(statut) ? statut : undefined;
  const query = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 80) : '';

  const [{ items, total }, counts] = await Promise.all([
    listContactMessages({ status: filter ? MESSAGE_FILTER_PARAMS[filter] : undefined, q: query || undefined }),
    countContactMessagesByStatus(),
  ]);

  const q = query ? `&q=${encodeURIComponent(query)}` : '';
  const filters = [
    { label: `Tous (${counts.ALL})`, href: query ? `${ADMIN_MESSAGES_PATH}?q=${encodeURIComponent(query)}` : ADMIN_MESSAGES_PATH, active: !filter },
    ...(Object.keys(MESSAGE_FILTER_PARAMS) as MessageFilterKey[]).map((key) => ({
      label: `${FILTER_LABELS[key]} (${counts[MESSAGE_FILTER_PARAMS[key]]})`,
      href: `${ADMIN_MESSAGES_PATH}?statut=${key}${q}`,
      active: filter === key,
    })),
  ];

  return (
    <main>
      <div className="page-head">
        <h1>Messages</h1>
      </div>

      <div className="toolbar">
        <nav aria-label="Filtrer par état" className="filter-links">
          {filters.map((entry) => (
            <Link key={entry.label} href={entry.href} aria-current={entry.active ? 'page' : undefined}>
              {entry.label}
            </Link>
          ))}
        </nav>
        <form action={ADMIN_MESSAGES_PATH} method="get" role="search" className="search-form">
          {filter && <input type="hidden" name="statut" value={filter} />}
          <label className="visually-hidden" htmlFor="q">
            Rechercher un message
          </label>
          <input id="q" name="q" type="search" defaultValue={query} placeholder="Nom, téléphone, mot du message" maxLength={80} />
          <button className="btn btn-quiet" type="submit">
            Chercher
          </button>
        </form>
      </div>

      {items.length === 0 ? (
        filter || query ? (
          <EmptyState title="Aucun message ne correspond" description="Essayez un autre mot ou retirez le filtre." action={{ href: ADMIN_MESSAGES_PATH, label: 'Voir tous les messages' }} />
        ) : (
          <EmptyState title="Aucun message pour le moment" description="Les messages envoyés depuis le site apparaîtront ici, avec une pastille dans le menu tant que vous ne les avez pas ouverts." />
        )
      ) : (
        <>
          <ul className="order-list">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={adminMessagePath(item.id)} className="order-row">
                  <span className="order-row-head">
                    <strong>{item.name}</strong>
                    <span className="help-text">
                      {MESSAGE_SOURCE_LABELS[item.source]}
                      {item.phoneE164 ? ` · ${formatPhoneDisplay(item.phoneE164)}` : ''}
                    </span>
                  </span>
                  <span className="order-row-meta">
                    <span className="badge-row">
                      <span className={`badge ${item.status === 'NEW' ? 'badge-warn' : item.status === 'DONE' ? 'badge-ok' : ''}`}>{MESSAGE_STATUS_LABELS[item.status]}</span>
                      {isSuspectNote(item.internalNote) && <span className="badge">Suspect</span>}
                    </span>
                    <span className="help-text">{shortDateTime(item.createdAt.toISOString())}</span>
                  </span>
                  <span className="help-text">{excerpt(item.message)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {total > items.length && <p className="help-text">Les {items.length} messages les plus récents sont affichés sur {total}. Utilisez la recherche pour retrouver un ancien message.</p>}
        </>
      )}
    </main>
  );
}
