// Textes de l'accueil quand la réservation est fermée (valeur `0` de l'interrupteur). Le teaser avec liste d'attente est abandonné
// (décision du 6 déc. 2026). Propositions à valider avec Leno'o (CDC §17.2, P-14 : accroche).
/** Slogan de la marque (13 déc. 2026) : titre de la robe 3D de l'accueil et signature du pied de page. */
export const BRAND_SLOGAN = 'L’élégance prend forme, maille après maille.';

export const TEASER = {
  kicker: 'Crochet Fantaisie',
  tagline: 'Tissées avec passion, portées avec élégance.',
  mark: 'By Leno’o',
  title: 'Bientôt à Bouaké',
  /** Titre du héros façon maquette : une lettre entre accolades est rendue en calligraphie (SwashText). */
  heroTitle: 'Bientôt à Bou{a}ké',
  lead: 'Des robes événementielles confectionnées par Leno’o, à louer pour vos plus beaux moments. La réservation en ligne n’est pas ouverte pour le moment : écrivez-nous sur WhatsApp pour être prévenue de l’ouverture.',
  /** Photo plein écran du héros (chemin dans public/). `null` tant que la vraie photo n'est pas fournie : fond vert du logo. */
  heroImage: null as string | null,
} as const;

/** Numéro WhatsApp de la marque (CDC D-42). L'e-mail, lui, vient des Réglages du back-office. */
export const BRAND_CONTACT = {
  label: 'Contact :',
  phone: '+2250709062550',
} as const;

/**
 * Accueil quand la réservation est ouverte (par défaut) : la landing complète (CDC §17.2) arrive à l'étape 8 ; d'ici là, le même
 * écran d'accueil mène à la collection au lieu d'annoncer une ouverture déjà faite. Propositions de texte à valider avec Leno'o.
 */
export const OPEN_HOME = {
  /** Accroche de marque (CDC §17.2, P-14 : à valider avec Leno'o). */
  tagline: 'Tissées avec passion, portées avec élégance.',
  title: 'Robe événementielle à Bouaké',
  /** Titre du héros façon maquette : une lettre entre accolades est rendue en calligraphie (SwashText). */
  heroTitle: 'Robe événe{m}entielle à Bou{a}ké',
  lead: 'Choisissez la vôtre, vérifiez ses dates libres et envoyez votre demande : la robe est livrée chez vous.',
  collectionLabel: 'Voir notre collection',
} as const;

export const WAITLIST = {
  title: 'Être prévenue de l’ouverture',
  firstNameLabel: 'Prénom',
  firstNamePlaceholder: 'Votre prénom',
  phoneLabel: 'Numéro WhatsApp',
  consent: 'J’accepte d’être contactée sur WhatsApp au sujet de l’ouverture de la collection. Mon numéro ne sert qu’à cela.',
  submit: 'Me prévenir',
  sending: 'Envoi…',
  success: 'Merci ! Vous serez prévenue dès l’ouverture de la collection.',
  error: 'L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez.',
  incomplete: 'Vérifiez les champs signalés.',
  rateLimited: 'Trop de tentatives. Réessayez dans quelques minutes.',
  unavailable: 'L’inscription est momentanément indisponible. Écrivez-nous sur WhatsApp.',
} as const;
