import type { MetadataRoute } from 'next';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH, collectionPath, dressPath, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { contentSitemapEntries } from '@/lib/seo/content-pages';
import { siteBaseUrl } from '@/lib/shop/seo';
import { listPublicCollections, listPublicDresses } from '@/server/services/rental-catalog.queries';

export const revalidate = 3600;

/**
 * Pages à indexer. Par défaut (réservation ouverte) : accueil, collection, chaque fiche robe `/robe/<slug>`, à propos et les pages de contenu.
 * Teaser (`NEXT_PUBLIC_RESERVATION_ENABLED=0`) : accueil et à propos seulement. Ni le back-office, ni les pages légales provisoires
 * (noindex tant qu'elles ne sont pas validées). Sans adresse de site configurée en production : vide.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBaseUrl();
  if (!base) return [];
  const [dresses, collections] = RESERVATION_ENABLED ? await Promise.all([listPublicDresses(), listPublicCollections()]) : [[], []];
  return [
    { url: `${base}${PUBLIC_ROUTES.home}` },
    ...(RESERVATION_ENABLED ? [{ url: `${base}${COLLECTION_PATH}` }, ...collections.map((collection) => ({ url: `${base}${collectionPath(collection.slug)}` })), ...dresses.map((dress) => ({ url: `${base}${dressPath(dress.slug)}` }))] : []),
    { url: `${base}${PUBLIC_ROUTES.about}` },
    // Pages de contenu (comment ça marche, FAQ, conditions, photographes, sur mesure, contact, livraison, aide) : seulement réservation ouverte,
    // car elles décrivent la réservation (CDC §17.5 à §17.11).
    ...(RESERVATION_ENABLED ? contentSitemapEntries(base, new Date()) : []),
  ];
}
