import type { RentalFaqItem } from '@/content/rental-faq';

// Données structurées des pages de contenu (CDC §11). Fonctions pures : elles renvoient des objets, la page les écrit dans une balise
// `application/ld+json`. Aucune adresse n'est publiée (CDC §17.9) : l'entreprise est une activité en « zone desservie » à Bouaké.

type JsonLd = Record<string, unknown>;

const absolute = (siteUrl: string, path: string): string => `${siteUrl.replace(/\/+$/, '')}${path}`;

/** Fil d'Ariane : « Accueil › Page ». */
export function breadcrumbJsonLd(siteUrl: string, trail: ReadonlyArray<{ name: string; path: string }>): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.name, item: absolute(siteUrl, entry.path) })),
  };
}

/** Page de questions et réponses : les réponses sont du texte brut (celles de `rentalFaqItems`). */
export function faqPageJsonLd(items: readonly RentalFaqItem[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
  };
}

export interface LocalBusinessInput {
  siteUrl: string;
  name: string;
  city: string;
  /** Liens des réseaux sociaux renseignés (un réseau sans lien n'est pas listé). */
  sameAs: ReadonlyArray<string | null | undefined>;
}

/** Activité de location de robes en zone desservie (sans adresse publique), pour la recherche locale « location robe Bouaké ». */
export function localBusinessJsonLd(input: LocalBusinessInput): JsonLd {
  const sameAs = input.sameAs.filter((link): link is string => typeof link === 'string' && /^https?:\/\//.test(link));
  return {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    '@id': `${absolute(input.siteUrl, '/')}#entreprise`,
    name: input.name,
    url: absolute(input.siteUrl, '/'),
    description: 'Location de robes événementielles livrées chez vous à Bouaké, et créations sur mesure.',
    areaServed: { '@type': 'City', name: input.city },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/** Sérialisation sûre pour une balise `<script>` : un `<` dans un texte ne peut pas fermer la balise. */
export const jsonLdScript = (data: JsonLd): string => JSON.stringify(data).replace(/</g, '\\u003c');
