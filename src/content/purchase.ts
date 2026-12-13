// Textes de l'achat et de la location sur la fiche robe, du panier et de la page collection (v0.21, 12 déc. 2026).
export const PURCHASE = {
  buy: 'Acheter',
  rent: 'Louer',
  buyOnRequest: 'Acheter sur demande',
  addedToCart: 'Ajoutée au panier',
  chooseSize: 'Choisissez une taille',
  priceOnRequest: 'Prix sur demande',
  madeToOrder: 'SUR COMMANDE – Confectionnée pour vous – Avance de 50 % à la commande.',
  rentNote: 'LOCATION – Livrée chez vous à Bouaké – Essayage sur place, sans frais.',
  reserved: 'Réservé',
  availableFrom: 'Disponible à partir du',
  availableIn: 'Redisponible dans',
  availableNow: 'Disponible maintenant',
} as const;

export const CART = {
  title: 'Panier',
  empty: 'Votre panier est vide.',
  emptyCta: 'Voir la collection',
  open: 'Ouvrir le panier',
  close: 'Fermer le panier',
  remove: 'Retirer',
  size: 'Taille',
  subtotal: 'Sous-total',
  partial: 'Hors articles sur demande.',
  checkout: 'Commander',
  checkoutNote: 'Votre commande part sur WhatsApp : Leno’o confirme le prix, le délai et l’avance de 50 %.',
  keepShopping: 'Continuer mes achats',
  made: 'SUR COMMANDE – Confectionnée pour vous – Avance de 50 %.',
  noWhatsapp: 'WhatsApp n’est pas encore configuré : écrivez-nous depuis la page Contact.',
} as const;

export const COLLECTIONS_SECTION = {
  title: 'Collections',
  lead: 'Nos',
  all: 'Toutes les collections',
  allAria: 'Voir toutes les collections',
  count: (n: number) => (n > 1 ? `${n} robes` : `${n} robe`),
  /** Cartes proposées tant qu'aucune collection n'a de robe publiée (même liens que les collections de départ du seed). */
  fallback: [
    { slug: null as string | null, name: 'Soirée', image: '/loader/modele-1.webp' },
    { slug: null as string | null, name: 'Au crochet', image: '/loader/modele-2.webp' },
  ],
  fallbackImages: ['/loader/modele-1.webp', '/loader/modele-2.webp', '/loader/modele-3.webp'],
} as const;
