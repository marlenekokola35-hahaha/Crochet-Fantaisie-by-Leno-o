import { SwashTitle } from '@/components/shop/SwashText';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';
import { CollectionExplorer } from './CollectionExplorer';

/**
 * Page collection (v0.21, refaite en v0.47) : titre et introduction (serveur), puis l'explorateur (pastilles Robe / Chemise / Ensemble, recherche, collections,
 * filtres, cartes à balayage). `current` : le lien de la collection affichée (absent = toutes les robes). Les collections sans robe publiée n'y figurent pas.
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
      </header>
      <CollectionExplorer collections={collections} current={current} dresses={dresses} />
    </section>
  );
}
