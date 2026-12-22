// Adresses publiques du site : une seule source de vérité (liens, sitemap, rafraîchissement du cache).
// Le menu, le panier, la commande et la confirmation sont des MODALS qui entrent par la droite : ils n'ont pas de page
// propre, seulement une ancre (#panier…) pour que le bouton Retour du téléphone les ferme au lieu de quitter le site.
// « Notre histoire » est la page dédiée /a-propos (ce n'est plus un modal).
// La boutique n'est plus une page : le catalogue est une section de la landing (ancre #boutique, juste après la section « guide »).
// L'ancienne adresse /boutique (avec ses filtres) est redirigée vers elle par next.config.mjs.

export const PUBLIC_ROUTES = {
  home: '/',
  shop: '/#boutique',
  categories: '/categories',
  about: '/a-propos',
  credits: '/credits',
  orderConfirmation: '/commande/confirmation',
  cgv: '/cgv',
  cgu: '/cgu',
  legalNotice: '/mentions-legales',
  privacy: '/politique-de-confidentialite',
  cookies: '/cookies',
} as const;

export const MODAL_HASHES = {
  cart: '#panier',
  checkout: '#commande',
  confirmation: '#confirmation',
  menu: '#menu',
  // Demande de réservation (CDC §5) : le formulaire et sa confirmation sont le même modal, à droite.
  reserve: '#reserver',
} as const;

export const productPath = (slug: string) => `/produit/${slug}`;

// Location de robes (CDC §17.3, §17.4).
export const COLLECTION_PATH = '/collection';
/** Favoris du visiteur (v0.47) : liste gardée dans son navigateur, sans compte. */
export const FAVORITES_PATH = '/favoris';
/** Page « Comment ça marche » (les deux parcours : acheter une création, louer une robe). */
export const HOW_IT_WORKS_PATH = '/comment-ca-marche';
/** Une collection (Soirée, Au crochet…) : la page /collection filtrée sur cette catégorie. */
export const collectionPath = (slug: string) => `${COLLECTION_PATH}/${slug}`;
/** Conditions de location (page de contenu, étape 8) : lien des e-mails de la location (lot C). */
export const RENTAL_TERMS_PATH = '/conditions-de-location';
export const RESERVATION_CONFIRMATION_PATH = '/reservation/confirmation';
export const reservationConfirmationPath = (reference: string) => `${RESERVATION_CONFIRMATION_PATH}?ref=${encodeURIComponent(reference)}`;
export const dressPath = (slug: string) => `/robe/${slug}`;
export const categoryPath = (slug: string) => `/categorie/${slug}`;
export const orderConfirmationPath = (reference: string) =>
  `${PUBLIC_ROUTES.orderConfirmation}?ref=${encodeURIComponent(reference)}`;
