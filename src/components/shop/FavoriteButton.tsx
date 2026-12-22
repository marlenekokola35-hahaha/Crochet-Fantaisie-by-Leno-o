'use client';

import { useFavorites } from './FavoritesProvider';

export function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.4c0 5.5-7.5 10.1-7.5 10.1Z" />
    </svg>
  );
}

/** Cœur d'une carte : ajoute ou retire la robe des favoris de ce navigateur. Le nom de la robe est dans le libellé lu par les lecteurs d'écran. */
export function FavoriteButton({ slug, name, withLabel = false }: { slug: string; name: string; withLabel?: boolean }) {
  const { has, toggle, hydrated } = useFavorites();
  const on = hydrated && has(slug);
  return (
    <button
      type="button"
      className={`${withLabel ? 'fav-text' : 'dc__fav'}${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggle(slug);
      }}
    >
      <HeartIcon filled={on} />
      {withLabel && <span aria-hidden="true">{on ? 'Dans mes favoris' : 'Ajouter aux favoris'}</span>}
    </button>
  );
}
