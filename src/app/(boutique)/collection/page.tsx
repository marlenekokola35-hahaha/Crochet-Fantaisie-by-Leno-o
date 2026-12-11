import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DressCard } from '@/components/shop/DressCard';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { listPublicDresses } from '@/server/services/rental-catalog.queries';
import { SwashTitle } from '@/components/shop/SwashText';

export const revalidate = 300;
export const metadata: Metadata = { title: SEO.collection.title, description: SEO.collection.description, alternates: { canonical: COLLECTION_PATH } };

/**
 * Collection (CDC §17.3). V1 : une seule catégorie visible, les robes événementielles ; ni onglet Femme / Homme ni filtre (P-17).
 * Tant que la réservation n'est pas ouverte (`NEXT_PUBLIC_RESERVATION_ENABLED`), la page n'existe pas.
 */
export default async function CollectionPage() {
  if (!RESERVATION_ENABLED) notFound();
  const dresses = await listPublicDresses();

  return (
    <section className="container section collection-page" aria-labelledby="collection-title">
      <p className="section-kicker">Robes événementielles</p>
      <h1 id="collection-title" className="section-title"><SwashTitle text={"La collection"} /></h1>
      <p className="lead">Toutes nos robes se louent à Bouaké pour 24 h ou plus. Ouvrez une fiche pour voir les mesures, le prix, la caution et les dates libres.</p>
      {dresses.length === 0 ? (
        <p>Les robes arrivent bientôt.</p>
      ) : (
        <ul className="dress-grid">
          {dresses.map((dress, index) => (
            <DressCard key={dress.id} dress={dress} priority={index < 2} />
          ))}
        </ul>
      )}
    </section>
  );
}
