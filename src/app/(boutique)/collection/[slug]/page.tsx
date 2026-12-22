import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoCards } from '@/content/demo-dresses';
import { CollectionView } from '@/components/shop/CollectionView';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { collectionPath } from '@/lib/constants/routes';
import { getPublicCollection, listPublicCollections, listPublicDresses } from '@/server/services/rental-catalog.queries';

export const revalidate = 60;

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (!RESERVATION_ENABLED) return {};
  const collection = await getPublicCollection(params.slug);
  if (!collection) return {};
  return {
    title: `${collection.name} – Collection Crochet Fantaisie`,
    description: collection.description ?? `La collection « ${collection.name} » de Crochet Fantaisie by Leno’o : robes à louer ou à acheter, à Bouaké.`,
    alternates: { canonical: collectionPath(collection.slug) },
  };
}

/** Une collection (Soirée, Au crochet…) : mêmes cartes que la page collection, limitées à cette catégorie. Collection inconnue ou archivée : 404. */
export default async function CollectionDetailPage({ params }: PageProps) {
  if (!RESERVATION_ENABLED) notFound();
  const collection = await getPublicCollection(params.slug);
  if (!collection) notFound();
  const [dresses, collections] = await Promise.all([listPublicDresses(collection.slug), listPublicCollections()]);
  return <CollectionView title={collection.name} intro={collection.description} current={collection.slug} collections={collections} dresses={dresses.length > 0 ? dresses : demoCards([collection]).slice(0, 3)} />;
}
