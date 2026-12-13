import { SwashTitle } from '@/components/shop/SwashText';
import Link from 'next/link';
import { COLLECTIONS_SECTION } from '@/content/purchase';
import { COLLECTION_PATH, collectionPath } from '@/lib/constants/routes';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';
import { DressTile } from './DressTile';

/**
 * Page collection (v0.21) : titre, liste des collections (Toutes · Soirée · Au crochet…) puis la grille de robes (3 colonnes sur ordinateur, 2 sur téléphone).
 * `current` : le lien de la collection affichée (absent = toutes les robes). Les collections sans robe publiée n'apparaissent pas dans la liste.
 */
export function CollectionView({ title, intro, current, collections, dresses }: { title: string; intro?: string | null; current?: string; collections: readonly CollectionCardData[]; dresses: readonly DressCardData[] }) {
  return (
    <section className="cl" aria-labelledby="collection-title">
      <header className="cl__head">
        <p className="section-kicker">Robes événementielles</p>
        <h1 id="collection-title" className="cl__title">
          <SwashTitle text={title} />
        </h1>
        {intro && <p className="cl__intro">{intro}</p>}
        {collections.length > 0 && (
          <nav className="cl__filters" aria-label="Collections">
            <Link href={COLLECTION_PATH} aria-current={current ? undefined : 'page'}>
              Toutes
            </Link>
            {collections.map((collection) => (
              <Link key={collection.id} href={collectionPath(collection.slug)} aria-current={current === collection.slug ? 'page' : undefined}>
                {collection.name}
                <span className="cl__count">{COLLECTIONS_SECTION.count(collection.count)}</span>
              </Link>
            ))}
          </nav>
        )}
      </header>

      {dresses.length === 0 ? (
        <p className="cl__empty">Les robes de cette collection arrivent bientôt.</p>
      ) : (
        <ul className="cl__grid">
          {dresses.map((dress, index) => (
            <DressTile key={dress.id} dress={dress} priority={index < 3} />
          ))}
        </ul>
      )}
    </section>
  );
}
