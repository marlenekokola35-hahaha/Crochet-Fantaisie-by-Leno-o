// Textes de l'accueil après le héros (CDC §17.2, v1.13) : bandeau de chiffres, scène vidéo « atelier », aperçu « À propos ».
// RÈGLES : aucun chiffre inventé ; titres de section de un ou deux mots (mise en page éditoriale, `editorial.css`).
import type { StatsConfig } from '@/lib/home-stats';

/** Activité avant le site (« plus de 50 », communiqué le 12 déc. 2026) ; les nombres comptés par la base s'y ajoutent. */
export const STATS_CONFIG: StatsConfig = { baselineDeliveries: 50, baselineCustomers: 50, minToShow: 10 };

export const HOME_STATS = {
  title: 'Chiffres',
  customersLabel: 'clientes satisfaites',
  deliveriesLabel: 'livraisons et expéditions',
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
  items: ['Mariage', 'Anniversaire', 'Cérémonie', 'Soirée', 'Shooting'],
  /** Une phrase par moment, dans l'ordre (à valider par Leno’o). */
  details: [
    'Pour le grand jour ou comme invitée, une tenue en crochet qui se remarque.',
    'Pour souffler vos bougies dans une robe qui sort de l’ordinaire.',
    'Une tenue soignée pour les grandes occasions et les photos de famille.',
    'Une pièce de caractère, pour les sorties qui se prolongent.',
    'Des créations crochetées qui donnent de la matière à vos images.',
  ],
  /** Images de chaque moment, dans l'ordre. EN ATTENDANT les vraies photos, ce sont celles du loader (public/loader/), reprises en boucle. */
  images: ['/loader/modele-1.webp', '/loader/modele-2.webp', '/loader/modele-3.webp'],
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

/** Bloc « Vidéos » (lot D) : alimenté depuis le back-office (/admin/videos) ; retiré tant qu'aucune vidéo n'est publiée. */
export const HOME_VIDEOS_BLOCK = { title: 'Vidéos', tag: '(Nos créations en mouvement)' } as const;

export const HOME_FAQ = {
  title: 'F{A}Q',
  tag: '(Questions fréquentes)',
  /** Identifiants dans `rentalFaqItems` : réservation, acompte, caution, essayage, hors de Bouaké. */
  ids: ['reserver', 'acompte', 'caution-restitution', 'essayage', 'hors-bouake'],
  cta: 'Toutes les questions',
} as const;

/**
 * Bloc « Processus » de l'accueil (14 déc. 2026, remplace « Comment ça marche ? » sur l'accueil) : vidéo, puis titre à gauche et texte à droite
 * sur ordinateur ; titre, vidéo, texte et bouton sur téléphone. Le détail des deux parcours reste sur la page /comment-ca-marche.
 * Texte : chaque promesse reprend une étape déjà validée (content/process.ts) : calendrier des disponibilités, échange sur WhatsApp, vidéo de la création.
 */
export const HOME_PROCESS = {
  title: 'Processus',
  lead: 'Chaque création raconte une histoire. De la sélection de votre robe à sa confection personnalisée, découvrez un processus pensé pour vous accompagner, pas à pas.',
  text: 'Les dates libres sont visibles en ligne, vous échangez directement avec Leno’o sur WhatsApp et, pour une création, vous validez la tenue en vidéo avant la livraison : vous savez toujours où en est votre projet.',
  /** « Découvrir notre processus » : bouton secondaire (design-system.css), texte simple, sans flèche ni italique ; les trois mots sont assemblés dans ProcessLinkLabel. */
  cta: { verb: 'Découvrir', middle: 'notre', noun: 'processus' },
} as const;

/** Appel à l'action avant le contact (réf. CTA de Meëra) : photo qui se fond en dégradé dans une carte verte, titre, texte, bouton principal et secondaire. */
export const HOME_CTA = {
  title: 'Une occasion particulière en vue ?',
  text: 'Une envie de création unique ? Leno’o vous accompagne pour donner vie à vos envies.',
  primary: 'Réserver maintenant',
  photoAlt: 'Robe blanche en crochet ornée de perles, présentée sur un mannequin doré.',
} as const;

export const HOME_FINAL = {
  title: 'Contact',
  ctaCollection: 'Découvrir la collection',
  ctaWhatsapp: 'Écrire à Leno’o sur WhatsApp',
} as const;

/**
 * Formulaire de contact de l'accueil (bloc « Contact »), version minimale : trois champs, une case, un bouton. Vouvoiement.
 * Les messages d'erreur des champs viennent du schéma partagé (`contact.schema.ts`) ; ceux-ci ne couvrent que ce qui est propre à
 * ce formulaire (un seul champ pour WhatsApp OU e-mail).
 */
export const HOME_CONTACT = {
  nameLabel: 'Votre nom',
  namePlaceholder: 'Nom et prénom',
  contactLabel: 'WhatsApp ou e-mail',
  contactPlaceholder: '07 00 00 00 00',
  contactHelp: 'Leno’o vous répond par ce moyen.',
  contactEmpty: 'Indiquez votre numéro WhatsApp ou votre adresse e-mail.',
  contactInvalid: 'Indiquez un numéro WhatsApp ou une adresse e-mail valide.',
  messageLabel: 'Votre message',
  messagePlaceholder: 'La robe, la date, la taille…',
  consent: 'J’accepte que mes informations servent à répondre à ma demande.',
  submit: 'Envoyer',
  sending: 'Envoi…',
  success: 'Merci, votre message est bien envoyé. Leno’o vous répond bientôt.',
  again: 'Envoyer un autre message',
  error: 'Votre message n’a pas pu être envoyé. Vérifiez votre connexion et réessayez, ou écrivez-nous sur WhatsApp.',
  noScript: 'L’envoi du message demande JavaScript. Vous pouvez aussi écrire à Leno’o sur WhatsApp.',
  whatsappFallback: 'Écrire sur WhatsApp',
} as const;
