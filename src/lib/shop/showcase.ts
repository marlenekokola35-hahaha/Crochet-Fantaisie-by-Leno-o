import { cloudinaryTransform } from '@/lib/cloudinary-url';
import { dressPath } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import type { DressCardData } from '@/server/services/rental-catalog.queries';

/** Une vignette du carrousel WebGL : où elle mène, quelle image elle montre, quel texte la légende affiche. */
export interface ShowcaseItem {
  href: string;
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
}

/** Sous ce nombre de robes, le défilement courbe n'a pas de sens : on affiche la grille de cartes classique. */
export const SHOWCASE_MIN_WEBGL = 3;

/** Largeur (px) de l'image envoyée à la carte graphique : assez fine pour la plus grande carte, sans gaspiller le réseau du téléphone. */
export const SHOWCASE_TEXTURE_WIDTH = 720;

export function showcaseTextureUrl(url: string): string {
  return cloudinaryTransform(url, `c_fill,ar_4:5,w_${SHOWCASE_TEXTURE_WIDTH},f_auto,q_auto`);
}

/**
 * Robes du catalogue → vignettes du carrousel. Une robe sans photo est écartée (rien à montrer) ; chaque clic mène à SA fiche (`/robe/<slug>`).
 * Le prix n'est écrit que s'il est renseigné : aucun montant inventé.
 */
export function toShowcaseItems(dresses: readonly DressCardData[], limit = 24): ShowcaseItem[] {
  const items: ShowcaseItem[] = [];
  for (const dress of dresses) {
    if (!dress.image) continue;
    items.push({
      href: dressPath(dress.slug),
      src: showcaseTextureUrl(dress.image.url),
      alt: dress.image.alt || dress.name,
      title: dress.name,
      ...(dress.price24h !== null ? { subtitle: `dès ${formatFcfa(dress.price24h)} / 24 h` } : {}),
    });
    if (items.length >= limit) break;
  }
  return items;
}
