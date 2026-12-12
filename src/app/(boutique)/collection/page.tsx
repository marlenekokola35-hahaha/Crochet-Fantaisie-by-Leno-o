import { PageShell } from '@/components/shop/PageShell';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DressCard } from '@/components/shop/DressCard';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { listPublicDresses } from '@/server/services/rental-catalog.queries';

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
    <PageShell kicker="Robes événementielles" title="La collection" intro="Toutes nos robes se louent à Bouaké pour 24 h ou plus. Ouvrez une fiche pour voir les mesures, le prix, la caution et les dates libres.">
      {dresses.length === 0 ? (
        <p>Les robes arrivent bientôt.</p>
      ) : (
        <ul className="dress-grid">
          {dresses.map((dress, index) => (
            <DressCard key={dress.id} dress={dress} priority={index < 2} />
          ))}
        </ul>
      )}
    </PageShell>
  );
}
