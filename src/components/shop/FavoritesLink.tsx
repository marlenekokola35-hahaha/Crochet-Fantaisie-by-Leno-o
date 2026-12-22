'use client';

import Link from 'next/link';
import { FAVORITES_PATH } from '@/lib/constants/routes';
import { HeartIcon } from './FavoriteButton';
import { useFavorites } from './FavoritesProvider';

/** Icône des favoris dans l'en-tête (ordinateur et téléphone), à côté du panier. La pastille n'apparaît qu'avec au moins un favori. */
export function FavoritesLink() {
  const { count, hydrated } = useFavorites();
  const n = hydrated ? count : 0;
  return (
    <Link href={FAVORITES_PATH} className="cart-btn fav-btn" aria-label={n > 0 ? `Mes favoris (${n})` : 'Mes favoris'}>
      <HeartIcon />
      {n > 0 && (
        <span className="cart-btn__count" aria-hidden="true">
          {n}
        </span>
      )}
    </Link>
  );
}
