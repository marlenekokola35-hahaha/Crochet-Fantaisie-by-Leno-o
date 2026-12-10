import type { Metadata } from 'next';
import type { ContentPage } from './content-pages';

/** Métadonnées d'une page de contenu : titre exact (sans le modèle de titre du site), description, adresse canonique et aperçu de partage. */
export function contentMetadata(page: ContentPage): Metadata {
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { title: page.title, description: page.description, url: page.path, type: 'website', locale: 'fr_FR', siteName: 'Crochet Fantaisie' },
  };
}
