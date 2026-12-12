// Pages de contenu de l'étape 8 : adresse, titre, description, place dans le menu et le pied de page. Une seule liste, lue par les pages (métadonnées),
// par le plan du site (`sitemap.ts`), par le menu et par le pied de page : une page ne peut plus être dans le menu sans être dans le plan du site.
// Recherche visée : « location robe Bouaké » et variantes (CDC §11). Titres : 60 caractères au plus ; descriptions : 160 au plus (un test le vérifie).
import { tryNormalizeSiteUrl } from '@/lib/shop/seo';

export interface ContentPage {
  path: string;
  /** Titre de l'onglet et des résultats de recherche, marque comprise. */
  title: string;
  description: string;
  /** Intitulé court dans le menu et le pied de page. */
  label: string;
  priority: number;
  changeFrequency: 'weekly' | 'monthly' | 'yearly';
}

export const CONTENT_PAGES = [
  {
    path: '/comment-ca-marche',
    title: 'Comment louer une robe à Bouaké | Crochet Fantaisie',
    description: 'De la demande à la restitution de la caution : choisir une robe, verser l’acompte, essayer chez vous à Bouaké, rendre la robe. Toutes les étapes en clair.',
    label: 'Comment ça marche',
    priority: 0.8,
    changeFrequency: 'monthly',
  },
  {
    path: '/photographes',
    title: 'Location de robes pour shooting photo à Bouaké',
    description: 'Photographes : louez des robes Crochet Fantaisie à l’heure ou à la demi-journée pour vos séances à Bouaké. Demandez une offre à Leno’o sur WhatsApp.',
    label: 'Photographes',
    priority: 0.6,
    changeFrequency: 'monthly',
  },
  {
    path: '/sur-mesure',
    title: 'Robe sur mesure à Bouaké, à louer ou à acheter',
    description: 'Une robe confectionnée à votre taille : pour la location (environ un mois) ou une création à acheter avec avance et vidéo de la tenue terminée.',
    label: 'Sur mesure',
    priority: 0.7,
    changeFrequency: 'monthly',
  },
  {
    path: '/faq',
    title: 'Questions fréquentes sur la location de robes | Bouaké',
    description: 'Acompte, caution, essayage, retard, pressing, annulation : les réponses de Crochet Fantaisie aux questions sur la location de robes à Bouaké.',
    label: 'Questions fréquentes',
    priority: 0.7,
    changeFrequency: 'monthly',
  },
  {
    path: '/conditions-de-location',
    title: 'Conditions de location de robes | Crochet Fantaisie',
    description: 'Conditions de location Crochet Fantaisie à Bouaké : acompte, caution, livraison, retour, retard, entretien, dégâts, perte et annulation.',
    label: 'Conditions de location',
    priority: 0.5,
    changeFrequency: 'yearly',
  },
  {
    path: '/contact',
    title: 'Contacter Crochet Fantaisie by Leno’o | Bouaké',
    description: 'Écrivez à Leno’o sur WhatsApp pour une question, une demande de robe ou une création sur mesure. Location à Bouaké, livraison chez vous.',
    label: 'Contact',
    priority: 0.6,
    changeFrequency: 'yearly',
  },
  {
    path: '/livraison',
    title: 'Livraison et expédition | Crochet Fantaisie',
    description: 'Robes livrées chez vous à Bouaké avec essayage sur place ; créations expédiées partout en Côte d’Ivoire. Écrivez à Leno’o pour les modalités.',
    label: 'Livraison',
    priority: 0.6,
    changeFrequency: 'monthly',
  },
  {
    path: '/aide',
    title: 'Aide : location de robes à Bouaké | Crochet Fantaisie',
    description: 'Besoin d’aide ? Retrouvez comment ça marche, la FAQ, la livraison et l’expédition, les conditions de location et le contact de Leno’o.',
    label: 'Aide',
    priority: 0.5,
    changeFrequency: 'monthly',
  },
] as const satisfies readonly ContentPage[];

export type ContentPagePath = (typeof CONTENT_PAGES)[number]['path'];

export function contentPage(path: ContentPagePath): ContentPage {
  const page = CONTENT_PAGES.find((entry) => entry.path === path);
  if (!page) throw new Error(`Page de contenu inconnue : ${path}`);
  return page;
}

/** Entrées du plan du site (`sitemap.ts`) : `[...existant, ...contentSitemapEntries(siteUrl, now)]`. */
export function contentSitemapEntries(siteUrl: string, lastModified: Date): Array<{ url: string; lastModified: Date; changeFrequency: ContentPage['changeFrequency']; priority: number }> {
  const base = siteUrl.replace(/\/+$/, '');
  return CONTENT_PAGES.map((page) => ({ url: `${base}${page.path}`, lastModified, changeFrequency: page.changeFrequency, priority: page.priority }));
}

/** Entrées du menu et du pied de page : `{ href, label }`. */
export const contentLinks = (): Array<{ href: string; label: string }> => CONTENT_PAGES.map((page) => ({ href: page.path, label: page.label }));

/** Adresse publique du site, sans barre finale : `NEXT_PUBLIC_SITE_URL` (déjà utilisée par le plan du site), sinon le domaine prévu (D-30). */
export const contentSiteUrl = (): string => tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) ?? 'https://crochetfantaisie.com';
