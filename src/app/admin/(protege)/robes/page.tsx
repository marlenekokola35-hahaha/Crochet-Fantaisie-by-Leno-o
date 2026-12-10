import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/admin/EmptyState';
import { cloudinaryThumbnail } from '@/lib/cloudinary-url';
import { PRODUCT_STATUS_LABELS, type ProductStatusValue } from '@/lib/constants/product';
import { formatFcfa } from '@/lib/money';
import { requireAdminPage } from '@/server/auth/guards';
import { listAdminDresses } from '@/server/services/dresses-admin.service';

export const metadata: Metadata = { title: 'Robes' };
export const dynamic = 'force-dynamic';

interface DressesPageProps {
  searchParams: { statut?: string | string[]; q?: string | string[] };
}

const STATUS_BY_PARAM: Record<string, ProductStatusValue> = {
  publiees: 'PUBLISHED',
  brouillons: 'DRAFT',
  archivees: 'ARCHIVED',
};

const BADGE_BY_STATUS: Record<ProductStatusValue, string> = {
  PUBLISHED: 'badge-ok',
  DRAFT: 'badge-muted',
  ARCHIVED: 'badge-warn',
};

const BASE = '/admin/robes';

export default async function DressesPage({ searchParams }: DressesPageProps) {
  await requireAdminPage(); // chaque page vérifie : un layout ne protège pas ses pages à lui seul

  const statut = typeof searchParams.statut === 'string' ? searchParams.statut : undefined;
  const status = statut ? STATUS_BY_PARAM[statut] : undefined;
  const query = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 80) : '';

  const dresses = await listAdminDresses({ status, query });
  const hasFilter = Boolean(status || query);

  const queryPart = query ? `&q=${encodeURIComponent(query)}` : '';
  const filters = [
    { label: 'Toutes', href: query ? `${BASE}?q=${encodeURIComponent(query)}` : BASE, active: !status },
    { label: 'Publiées', href: `${BASE}?statut=publiees${queryPart}`, active: status === 'PUBLISHED' },
    { label: 'Brouillons', href: `${BASE}?statut=brouillons${queryPart}`, active: status === 'DRAFT' },
    { label: 'Archivées', href: `${BASE}?statut=archivees${queryPart}`, active: status === 'ARCHIVED' },
  ];

  return (
    <main>
      <div className="page-head">
        <h1>Robes</h1>
        <Link className="btn" href={`${BASE}/nouveau`}>
          Nouvelle robe
        </Link>
      </div>

      <div className="toolbar">
        <nav aria-label="Filtrer par statut" className="filter-links">
          {filters.map((filter) => (
            <Link key={filter.label} href={filter.href} aria-current={filter.active ? 'page' : undefined}>
              {filter.label}
            </Link>
          ))}
        </nav>
        <form action={BASE} method="get" role="search" className="search-form">
          {status && statut && <input type="hidden" name="statut" value={statut} />}
          <label className="visually-hidden" htmlFor="q">
            Rechercher une robe
          </label>
          <input id="q" name="q" type="search" defaultValue={query} placeholder="Nom ou référence" maxLength={80} />
          <button className="btn btn-quiet" type="submit">
            Chercher
          </button>
        </form>
      </div>

      {dresses.length === 0 ? (
        hasFilter ? (
          <EmptyState title="Aucune robe ne correspond" description="Essaie un autre mot ou retire le filtre." action={{ href: BASE, label: 'Voir toutes les robes' }} />
        ) : (
          <EmptyState title="Aucune robe pour le moment" description="Crée ta première robe : elle restera en brouillon tant que tu ne la publies pas." action={{ href: `${BASE}/nouveau`, label: 'Créer la première robe' }} />
        )
      ) : (
        <ul className="product-list">
          {dresses.map((dress) => {
            const image = dress.images[0];
            const activeSizes = dress.variants.filter((variant) => variant.isActive).length;
            return (
              <li key={dress.id}>
                <Link href={`${BASE}/${dress.id}`} className="product-row">
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cloudinaryThumbnail(image.url, 160)} alt={image.alt} width={64} height={64} loading="lazy" />
                  ) : (
                    <span className="product-placeholder" aria-hidden="true" />
                  )}
                  <span className="product-info">
                    <strong>
                      {dress.name}
                      {dress.reference ? ` (${dress.reference})` : ''}
                    </strong>
                    <span className="help-text">
                      {dress.price24h === null ? 'Tarif à confirmer' : `${formatFcfa(dress.price24h)} / 24 h`} · {activeSizes === 0 ? 'Aucun exemplaire proposé' : `${activeSizes} exemplaire${activeSizes > 1 ? 's' : ''}`}
                    </span>
                  </span>
                  <span className={`badge ${BADGE_BY_STATUS[dress.status]}`}>{PRODUCT_STATUS_LABELS[dress.status]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
