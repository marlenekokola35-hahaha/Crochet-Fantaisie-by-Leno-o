import { revalidatePath } from 'next/cache';
import { COLLECTION_PATH, PUBLIC_ROUTES, categoryPath, dressPath, productPath } from '@/lib/constants/routes';

type MaybeSlug = string | null | undefined;

/**
 * Rafraîchit les pages publiques après une modification dans le back-office.
 * On passe aussi l'ANCIEN slug quand il change : sa redirection doit rester à jour.
 */
export function revalidateCatalog(options: { products?: MaybeSlug[]; categories?: MaybeSlug[] } = {}): void {
  revalidatePath(PUBLIC_ROUTES.home);
  revalidatePath(PUBLIC_ROUTES.categories);
  for (const slug of new Set(options.products ?? [])) if (slug) revalidatePath(productPath(slug));
  for (const slug of new Set(options.categories ?? [])) if (slug) revalidatePath(categoryPath(slug));
}

/**
 * Rafraîchit les pages publiques d'une robe après une modification dans le back-office : l'accueil, la collection et la fiche.
 * On passe aussi l'ANCIEN slug quand il change (sa redirection doit rester à jour).
 */
export function revalidateDresses(slugs: MaybeSlug[] = []): void {
  revalidatePath(PUBLIC_ROUTES.home);
  revalidatePath(COLLECTION_PATH);
  for (const slug of new Set(slugs)) if (slug) revalidatePath(dressPath(slug));
}

/**
 * Rafraîchit TOUTES les pages publiques après une modification des zones, des frais ou des délais : la liste des
 * zones est embarquée dans le formulaire de commande (layout) et les délais dans la FAQ de la landing.
 */
export function revalidateDelivery(): void {
  revalidatePath('/', 'layout');
}

/** Rafraîchit l'accueil (héros et vidéos) et, si la vidéo est celle d'une robe, sa fiche. */
export function revalidateVideos(dressSlugs: MaybeSlug[] = []): void {
  revalidatePath(PUBLIC_ROUTES.home);
  for (const slug of new Set(dressSlugs)) if (slug) revalidatePath(dressPath(slug));
}

export function revalidateTestimonials(): void {
  revalidatePath(PUBLIC_ROUTES.home);
}
