import Link from 'next/link';
import { COLLECTIONS_SECTION } from '@/content/purchase';
import { cloudinaryTransform } from '@/lib/cloudinary-url';
import { COLLECTION_PATH, collectionPath } from '@/lib/constants/routes';
import type { CollectionCardData } from '@/server/services/rental-catalog.queries';

function Star({ className }: { className?: string }) {
  return (
    <svg className={className} width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true" focusable="false">
      <path d="M17 1c.9 9.3 6.7 15.1 16 16-9.3.9-15.1 6.7-16 16-.9-9.3-6.7-15.1-16-16C10.3 16.1 16.1 10.3 17 1z" fill="currentColor" />
    </svg>
  );
}

/**
 * Section « Collections » de l'accueil (v0.21), avant « Moments » : de grandes cartes verticales à faire défiler (modèle de la référence). Chaque carte
 * mène à la page de SA collection (/collection/<lien>). Image : celle choisie dans /admin/categories, sinon la première photo d'une robe de la collection.
 * Tant qu'aucune collection n'a de robe publiée, deux cartes par défaut (Soirée, Au crochet) mènent à la page collection.
 */
export function CollectionsBlock({ collections }: { collections: readonly CollectionCardData[] }) {
  const cards = collections.length > 0
    ? collections.map((collection, index) => ({
        key: collection.id,
        href: collectionPath(collection.slug),
        name: collection.name,
        count: COLLECTIONS_SECTION.count(collection.count),
        src: collection.imageUrl ? cloudinaryTransform(collection.imageUrl, 'c_fill,ar_3:4,w_900,f_auto,q_auto') : (COLLECTIONS_SECTION.fallbackImages[index % COLLECTIONS_SECTION.fallbackImages.length] ?? '/loader/modele-1.webp'),
      }))
    : COLLECTIONS_SECTION.fallback.map((card) => ({ key: card.name, href: COLLECTION_PATH, name: card.name, count: '', src: card.image }));

  return (
    <section id="collections" className="cs" aria-labelledby="collections-title">
      <Star className="cs__star" />
      <header className="cs__head">
        <h2 id="collections-title" className="cs__title">
          <em>{COLLECTIONS_SECTION.lead}</em> {COLLECTIONS_SECTION.title}
        </h2>
        <Link className="cs__all" href={COLLECTION_PATH} data-track="collection_link" aria-label={COLLECTIONS_SECTION.allAria}>
          {COLLECTIONS_SECTION.all}
        </Link>
      </header>
      <hr className="cs__rule" />
      <ul className="cs__track" aria-label="Collections">
        {cards.map((card, index) => (
          <li key={card.key} className="cs__item">
            <Link href={card.href} className="cs__card" data-track="collection_link">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="cs__img" src={card.src} alt="" width={900} height={1200} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
              <span className="cs__shade" aria-hidden="true" />
              <Star className="cs__card-star" />
              <span className="cs__label">
                <span className="cs__name">{card.name}</span>
                {card.count && <span className="cs__count">{card.count}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
