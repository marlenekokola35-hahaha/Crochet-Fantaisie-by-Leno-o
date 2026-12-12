import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_COLLECTION } from '@/content/home';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { toShowcaseItems } from '@/lib/shop/showcase';
import { WebglShowcase } from '@/components/shop/WebglShowcase';
import type { DressCardData } from '@/server/services/rental-catalog.queries';
import { FeaturedSlider } from './FeaturedSlider';

/** Bloc collection de l'accueil. Sans robe publiée (ou réservation fermée) : rien n'est affiché. « Les plus demandées » seulement si Leno'o a marqué ces robes. */
export function CollectionBlock({ dresses, featured }: { dresses: readonly DressCardData[]; featured: boolean }) {
  if (dresses.length === 0) return null;
  const items = toShowcaseItems(dresses);
  return (
    <EditorialSection
      id="collection"
      title={HOME_COLLECTION.title}
      tag={featured ? HOME_COLLECTION.tagFeatured : HOME_COLLECTION.tagDefault}
      tone="light"
      wide={items.length > 0 ? <WebglShowcase items={items} label={HOME_COLLECTION.title} fallback={<FeaturedSlider dresses={dresses} />} /> : <FeaturedSlider dresses={dresses} />}
    >
      <p>{HOME_COLLECTION.text}</p>
      <Link className="ed__link" href={COLLECTION_PATH} data-track="collection_link">
        {HOME_COLLECTION.cta}
      </Link>
    </EditorialSection>
  );
}
