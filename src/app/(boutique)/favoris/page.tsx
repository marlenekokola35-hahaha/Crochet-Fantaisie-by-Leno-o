import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoCards } from '@/content/demo-dresses';
import { FavoritesView } from '@/components/shop/FavoritesView';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { FAVORITES_PATH } from '@/lib/constants/routes';
import { listPublicDresses } from '@/server/services/rental-catalog.queries';

export const revalidate = 60;
// Page propre à chaque visiteur (sa liste est dans son navigateur) : rien à référencer.
export const metadata: Metadata = { title: 'Mes favoris', robots: { index: false, follow: true }, alternates: { canonical: FAVORITES_PATH } };

/** Mes favoris (v0.47) : le serveur envoie les robes publiées, le navigateur garde celles que le visiteur a choisies. Tant que la réservation n'est pas ouverte, la page n'existe pas. */
export default async function FavoritesPage() {
  if (!RESERVATION_ENABLED) notFound();
  const dresses = await listPublicDresses();
  return <FavoritesView dresses={dresses.length > 0 ? dresses : demoCards([])} />;
}
