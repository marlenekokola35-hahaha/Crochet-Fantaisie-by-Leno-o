import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoCards } from '@/content/demo-dresses';
import { CollectionView } from '@/components/shop/CollectionView';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { listPublicCollections, listPublicDresses } from '@/server/services/rental-catalog.queries';

// « Réservé » dépend de l'heure : la page se recalcule toutes les minutes au plus.
export const revalidate = 60;
export const metadata: Metadata = { title: SEO.collection.title, description: SEO.collection.description, alternates: { canonical: COLLECTION_PATH } };

/**
 * Collection (CDC §17.3, v0.21) : toutes les robes publiées, avec la liste des collections (Soirée, Au crochet…) pour filtrer.
 * Tant que la réservation n'est pas ouverte (`NEXT_PUBLIC_RESERVATION_ENABLED`), la page n'existe pas.
 */
export default async function CollectionPage() {
  if (!RESERVATION_ENABLED) notFound();
  const [dresses, collections] = await Promise.all([listPublicDresses(), listPublicCollections()]);
  return <CollectionView title="La collection" intro="Toutes nos robes se louent à Bouaké pour 24 h ou plus, et beaucoup se commandent à l’achat. Ouvrez une fiche pour voir les mesures, les prix, la caution et les dates libres." collections={collections} dresses={dresses.length > 0 ? dresses : demoCards([]).slice(0, 3)} />;
}
