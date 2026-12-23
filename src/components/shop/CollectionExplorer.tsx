'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COLLECTION_PATH, collectionPath } from '@/lib/constants/routes';
import { type DressFilters, type DressSort, EMPTY_FILTERS, activeFilterCount, filterDresses } from '@/lib/shop/dress-filter';
import { GARMENTS, GARMENT_LABEL, type Garment } from '@/lib/shop/garment';
import { formatFcfa } from '@/lib/money';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';
import { DressTile } from './DressTile';

/**
 * Page collection (v0.47) : pastilles Robe / Chemise / Ensemble, recherche par nom, choix de la collection, tri, puis tiroir « Filtrer & affiner »
 * (type, taille, couleur, disponibilité, prix). Tout se filtre dans le navigateur sur les robes déjà chargées ; changer de collection ouvre sa page.
 */
const PAGE_SIZE = 12;

export function CollectionExplorer({ collections, current, dresses }: { collections: readonly CollectionCardData[]; current?: string; dresses: readonly DressCardData[] }) {
  const [filters, setFilters] = useState<DressFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [filters]);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const set = <K extends keyof DressFilters>(key: K, value: DressFilters[K]) => setFilters((previous) => ({ ...previous, [key]: value }));

  const shown = useMemo(() => {
    const price = filters.query.replace(/\s|fcfa/gi, '');
    if (!/^\d+$/.test(price)) return filterDresses(dresses, filters);
    return filterDresses(dresses, { ...filters, query: '' }).filter((dress) => [dress.price24h, dress.purchasePrice].some((value) => value !== null && String(value).includes(price)));
  }, [dresses, filters]);
  const garmentCount = (garment: Garment) => dresses.filter((dress) => (dress.garment ?? 'DRESS') === garment).length;
  const colors = useMemo(() => [...new Set(dresses.map((dress) => dress.colorHex?.toUpperCase()).filter((color): color is string => Boolean(color)))], [dresses]);
  const sizes = useMemo(() => [...new Set(dresses.flatMap((dress) => dress.sizeLabels ?? []))], [dresses]);
  const prices = dresses.map((dress) => dress.price24h).filter((price): price is number => price !== null);
  const topPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const activeCount = activeFilterCount(filters);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (dresses.length === 0) return <p className="cl__empty">Les robes de cette collection arrivent bientôt.</p>;
  return (
    <div className="cx">
      <nav className="cx__pills" aria-label="Collections">
        {[{ slug: '', name: 'Toutes' }, ...collections].map((item) => (
          <Link key={item.slug} className="btn-secondary" href={item.slug ? collectionPath(item.slug) : COLLECTION_PATH} aria-current={(current ?? '') === item.slug ? 'page' : undefined}>
            {'count' in item ? `${item.name} (${item.count})` : item.name}
          </Link>
        ))}
      </nav>
      <div className="cx__pills" role="group" aria-label="Type de pièce">
        {GARMENTS.map((garment) => (
          <button key={garment} type="button" className="btn-secondary" aria-pressed={filters.garment === garment} disabled={garmentCount(garment) === 0} onClick={() => set('garment', filters.garment === garment ? '' : garment)}>
            {GARMENT_LABEL[garment]} <span>({garmentCount(garment)})</span>
          </button>
        ))}
      </div>

      <div className="cx__bar">
        <input type="search" className="cx__search" value={filters.query} onChange={(event) => set('query', event.target.value)} placeholder="Nom ou prix" aria-label="Rechercher une robe par nom ou prix" />
        <button type="button" className="btn-secondary cx__filter" onClick={() => setOpen(true)} aria-haspopup="dialog">
          Filtrer{activeCount > 0 ? ` (${activeCount})` : ''}
        </button>
        <select aria-label="Trier" value={filters.sort} onChange={(event) => set('sort', event.target.value as DressSort)}>
          <option value="new">Nouveautés</option>
          <option value="asc">Prix croissant</option>
          <option value="desc">Prix décroissant</option>
        </select>
      </div>

      <p className="cx__count" aria-live="polite">
        {shown.length} pièce{shown.length > 1 ? 's' : ''} disponible{shown.length > 1 ? 's' : ''}
      </p>

      {shown.length === 0 ? (
        <p className="cl__empty">
          Aucune pièce ne correspond à ces filtres.{' '}
          <button type="button" className="cx__link" onClick={() => setFilters(EMPTY_FILTERS)}>
            Tout réinitialiser
          </button>
        </p>
      ) : (
        <>
        <ul className="cl__grid">
          {shown.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((dress, index) => (
            <DressTile key={dress.id} dress={dress} priority={index < 3} />
          ))}
        </ul>
        {shown.length > PAGE_SIZE && (
          <nav className="cx__pills cx__pager" aria-label="Pagination">
            {Array.from({ length: Math.ceil(shown.length / PAGE_SIZE) }, (_, i) => (
              <button
                key={i}
                type="button"
                className="btn-secondary"
                aria-label={`Page ${i + 1}`}
                aria-current={i === page ? 'page' : undefined}
                onClick={(event) => {
                  event.currentTarget.closest('.cx')?.scrollIntoView({ block: 'start' });
                  setPage(i);
                }}
              >
                {i + 1}
              </button>
            ))}
          </nav>
        )}
        </>
      )}

      <div className={open ? 'cx__veil is-open' : 'cx__veil'} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={open ? 'cx__drawer is-open' : 'cx__drawer'} role="dialog" aria-modal="true" aria-label="Filtrer et affiner" aria-hidden={!open}>
        <header>
          <h2>Filtrer &amp; affiner</h2>
          <button type="button" ref={closeRef} onClick={() => setOpen(false)} aria-label="Fermer les filtres" tabIndex={open ? 0 : -1}>
            ×
          </button>
        </header>
        <div className="cx__panel">
          <details open>
            <summary>Type de pièce</summary>
            {(['', ...GARMENTS] as const).map((garment) => (
              <label key={garment || 'all'}>
                <input type="radio" name="garment" checked={filters.garment === garment} onChange={() => set('garment', garment)} />
                {garment ? GARMENT_LABEL[garment] : 'Toutes'}
              </label>
            ))}
          </details>
          {sizes.length > 0 && (
            <details>
              <summary>Taille</summary>
              <div className="cx__chips">
                {sizes.map((size) => (
                  <button key={size} type="button" className={filters.size === size ? 'is-on' : undefined} aria-pressed={filters.size === size} onClick={() => set('size', filters.size === size ? '' : size)}>
                    {size}
                  </button>
                ))}
              </div>
            </details>
          )}
          {colors.length > 0 && (
            <details>
              <summary>Couleur</summary>
              <div className="cx__chips">
                {colors.map((color) => (
                  <button key={color} type="button" className={filters.color === color ? 'cx__sw is-on' : 'cx__sw'} style={{ backgroundColor: color }} aria-pressed={filters.color === color} aria-label={`Couleur ${color}`} onClick={() => set('color', filters.color === color ? '' : color)} />
                ))}
              </div>
            </details>
          )}
          <details>
            <summary>Disponibilité</summary>
            <label>
              <input type="checkbox" checked={filters.availableOnly} onChange={(event) => set('availableOnly', event.target.checked)} />
              Disponible maintenant
            </label>
          </details>
          {topPrice > 0 && (
            <details>
              <summary>Prix maximum (24 h)</summary>
              <input type="range" min={0} max={topPrice} step={1000} value={filters.maxPrice ?? topPrice} aria-label="Prix maximum pour 24 heures" onChange={(event) => set('maxPrice', Number(event.target.value) >= topPrice ? null : Number(event.target.value))} />
              <p className="cx__max">{formatFcfa(filters.maxPrice ?? topPrice)}</p>
            </details>
          )}
        </div>
        <footer>
          <button type="button" className="btn-secondary" onClick={() => setFilters((previous) => ({ ...EMPTY_FILTERS, query: previous.query, sort: previous.sort }))}>
            Réinitialiser
          </button>
          <button type="button" className="btn-secondary is-primary" onClick={() => setOpen(false)}>
            Appliquer ({shown.length})
          </button>
        </footer>
      </aside>
    </div>
  );
}
