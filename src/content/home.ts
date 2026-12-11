// Textes de l'accueil après le héros (CDC §17.2, v1.13) : bandeau de chiffres, scène vidéo « atelier », aperçu « À propos ».
// RÈGLES : aucun chiffre inventé ; titres de section de un ou deux mots (mise en page éditoriale, `editorial.css`).
import type { StatsConfig } from '@/lib/home-stats';

/** À renseigner par Leno'o (nombres exacts, activité avant le site) ; `null` = rien d'ajouté à ce que compte la base. */
export const STATS_CONFIG: StatsConfig = { baselineDeliveries: null, baselineCustomers: null, minToShow: 10 };

export const HOME_STATS = {
  title: 'Chiffres',
  deliveriesLabel: 'livraisons effectuées',
  customersLabel: 'clientes accompagnées',
  // Location : livrée chez vous à Bouaké (RM-37). Créations à acheter : expédiées partout en Côte d'Ivoire (décision du 10 déc. 2026).
  // ❓ Q-26 : confirmer ce périmètre et fournir les modalités d'expédition (délais, frais, transporteur).
  coverage: [
    { value: 'Bouaké', label: 'robes livrées chez vous, essayage sur place' },
    { value: 'Côte d’Ivoire', label: 'créations expédiées partout dans le pays' },
  ],
} as const;

export const HOME_SCROLL = {
  label: 'L’atelier de Leno’o : du croquis à la robe',
  poster: { portrait: '/video/robe-poster.jpg', landscape: '/video/robe-poster-16x9.jpg' },
  /**
   * Séquence d'images découpée dans les vidéos public/video/robe-*.mp4 (scripts/extract-scroll-frames.sh, 12 images/s ; les nombres
   * viennent de public/scroll/atelier/manifest.json). Servie par Cloudinary après `npm run media:sync` (voir docs/VIDEO-SCROLL.md).
   */
  frames: { path: '/scroll/atelier', counts: { portrait: 120, landscape: 120 } },
  lengthVh: 450,
  beats: [
    { at: 0, title: 'Croquis', text: 'Tout commence par un dessin : une idée, des couleurs, une silhouette.' },
    { at: 0.36, title: 'Maille', text: 'Chaque pièce est crochetée à la main, maille après maille, par Leno’o seule.' },
    { at: 0.7, title: 'Création', text: 'Une robe unique, prête à être portée le jour qui compte.' },
  ],
} as const;

export const HOME_ABOUT = {
  title: 'Leno’o',
  tag: '(À propos)',
  paragraphs: [
    'Chaque maille raconte une histoire. Depuis 2022, Leno’o crée seule, du croquis aux finitions, des tenues en crochet pensées pour les moments qui comptent.',
  ],
  cta: 'Lire son histoire',
} as const;

// ---------------------------------------------------------------------------------------------------------------------
// Suite de l'accueil (étape 8, CDC §17.2) : un titre d'UN mot par bloc (huit lettres au plus, §21.5). Rien d'inventé :
// chaque phrase reprend une règle du registre ou un texte déjà validé (about.ts, studio-pages.ts, rental-faq.ts).
// ---------------------------------------------------------------------------------------------------------------------

export const HOME_COLLECTION = {
  title: 'Robes',
  tagFeatured: '(Les plus demandées)',
  tagDefault: '(La collection)',
  text: 'Des robes en crochet, confectionnées à la main par Leno’o, à louer pour vos plus beaux moments.',
  cta: 'Voir toute la collection',
} as const;

export const HOME_OCCASIONS = {
  title: 'Moments',
  tag: '(Un modèle, votre événement)',
  text: 'Chaque robe est pensée pour un moment qui compte.',
  items: ['Mariage', 'Anniversaire', 'Gala', 'Cérémonie', 'Soirée', 'Shooting'],
} as const;

export const HOME_PHOTOGRAPHERS = {
  title: 'Shooting',
  tag: '(Espace photographes)',
  cta: 'Voir l’offre photographes',
} as const;

export const HOME_CUSTOM = {
  title: 'Sur mesure',
  tag: '(Création)',
  text: 'Faites confectionner un modèle à votre taille, pour le louer le temps d’un événement ou pour l’acheter.',
  cta: 'Découvrir le sur mesure',
} as const;

/** Photos réelles des créations et des matières. TANT QUE LA LISTE EST VIDE, le bloc « Galerie » n'est pas affiché : pas d'image générique (CDC §17.2). */
export const HOME_GALLERY: ReadonlyArray<{ src: string; alt: string }> = [];
export const HOME_GALLERY_BLOCK = { title: 'Galerie', tag: '(Matières et détails)' } as const;

export const HOME_FAQ = {
  title: 'FAQ',
  tag: '(Questions fréquentes)',
  /** Identifiants dans `rentalFaqItems` : réservation, acompte, caution, essayage, hors de Bouaké. */
  ids: ['reserver', 'acompte', 'caution-restitution', 'essayage', 'hors-bouake'],
  cta: 'Toutes les questions',
} as const;

export const HOME_FINAL = {
  title: 'Contact',
  ctaCollection: 'Découvrir la collection',
  ctaWhatsapp: 'Écrire à Leno’o sur WhatsApp',
} as const;
