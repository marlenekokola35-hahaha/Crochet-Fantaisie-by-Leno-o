'use client';

import { SwashTitle } from '@/components/shop/SwashText';
import Link from 'next/link';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import type { DressCardData } from '@/server/services/rental-catalog.queries';
import { DressTile } from './DressTile';
import { useFavorites } from './FavoritesProvider';

/** Page « Mes favoris » (v0.47) : les robes que ce navigateur a mises de côté. Une robe retirée du site disparaît de la liste d'elle-même. */
export function FavoritesView({ dresses }: { dresses: readonly DressCardData[] }) {
  const { slugs, hydrated } = useFavorites();
  const saved = slugs.map((slug) => dresses.find((dress) => dress.slug === slug)).filter((dress): dress is DressCardData => Boolean(dress));
  return (
    <section className="cl" aria-labelledby="favoris-title">
      <header className="cl__head">
        <p className="section-kicker">Robes événementielles</p>
        <h1 id="favoris-title" className="cl__title">
          <SwashTitle text="Mes favoris" />
        </h1>
        <p className="cl__intro">Gardés sur cet appareil, sans compte : ils restent tant que vous n’effacez pas les données du navigateur.</p>
      </header>
      {!hydrated ? null : saved.length === 0 ? (
        <p className="cl__empty">
          Aucun favori pour l’instant. Touchez le cœur d’une robe pour la retrouver ici.{' '}
          <Link href={COLLECTION_PATH} className="cx__link">
            Voir la collection
          </Link>
        </p>
      ) : (
        <ul className="cl__grid">
          {saved.map((dress, index) => (
            <DressTile key={dress.id} dress={dress} priority={index < 3} />
          ))}
        </ul>
      )}
    </section>
  );
}
