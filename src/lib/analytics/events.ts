// Contrat de l'analytique maison entre le navigateur et le serveur (cahier §7.6, P-43).
// LISTES FERMÉES : le serveur refuse tout type d'événement et tout identifiant de bouton absent d'ici. Rien de libre
// (pas de texte saisi, pas de montant, pas de donnée client) ne peut donc être enregistré par ce canal.

/**
 * Étapes du parcours de LOCATION, dans l'ordre (lot G) : fiche robe vue, dates choisies, formulaire de demande ouvert,
 * demande envoyée, acompte payé en ligne. Sans montant ni donnée de cliente, sans lien avec une réservation : l'événement
 * dit seulement « une étape a eu lieu dans ce navigateur ».
 */
export const FUNNEL_EVENTS = ['dress_view', 'dates_selected', 'request_started', 'request_submitted', 'deposit_paid'] as const;

/** Autres gestes mesurés (hors parcours) : lecture d'une vidéo (émis par le lot D, vidéos et liens). */
export const ENGAGEMENT_EVENTS = ['video_play'] as const;

/** Tout ce qu'un composant peut signaler avec `trackStep`. */
export const STEP_EVENTS = [...FUNNEL_EVENTS, ...ENGAGEMENT_EVENTS] as const;

/** `scene` : avancement de la scène vidéo « atelier » de l'accueil (identifiant dans SCENE_TARGETS ; signalé avec `trackScene`). */
export const TRACK_EVENT_TYPES = ['page_view', 'click', 'heartbeat', 'scene', ...STEP_EVENTS] as const;
export type TrackEventType = (typeof TRACK_EVENT_TYPES)[number];
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
export type StepEvent = (typeof STEP_EVENTS)[number];

/** Types enregistrés en base (la visite s'ouvre côté serveur ; le signal d'activité ne crée pas de ligne). */
export const STORED_EVENT_TYPES = ['visit_start', 'page_view', 'click', 'scene', ...STEP_EVENTS] as const;
export type StoredEventType = (typeof STORED_EVENT_TYPES)[number];

/** Boutons et liens du site public suivis : l'attribut `data-track="…"` doit porter l'une de ces valeurs. */
export const TRACK_TARGETS = [
  'header_logo',
  'header_menu',
  'header_reserve',
  'menu_link',
  'hero_collection',
  'hero_whatsapp',
  'collection_link',
  'dress_card',
  'slider_prev',
  'slider_next',
  'about_link',
  'steps_link',
  'whatsapp_page',
  'whatsapp_final',
  'whatsapp_footer',
  'whatsapp_contact',
  'whatsapp_reservation',
  'carousel_dress',
  'reserve_request',
  'footer_link',
  'social_link',
  'video_play',
  'newsletter_submit',
  'header_cart',
  'cart_checkout',
  'dress_buy',
  'dress_rent',
  'process_link',
  'cta_reserve',
  'cta_process',
] as const;
export type TrackTarget = (typeof TRACK_TARGETS)[number];

/** Étapes de la scène vidéo : départ, mi-parcours, fin. */
export const SCENE_TARGETS = ['atelier_start', 'atelier_half', 'atelier_end'] as const;
export type SceneTarget = (typeof SCENE_TARGETS)[number];

const TARGET_SET: ReadonlySet<string> = new Set(TRACK_TARGETS);
const SCENE_SET: ReadonlySet<string> = new Set(SCENE_TARGETS);
const TYPE_SET: ReadonlySet<string> = new Set(TRACK_EVENT_TYPES);

export const isTrackTarget = (value: unknown): value is TrackTarget => typeof value === 'string' && TARGET_SET.has(value);
export const isSceneTarget = (value: unknown): value is SceneTarget => typeof value === 'string' && SCENE_SET.has(value);
export const isTrackEventType = (value: unknown): value is TrackEventType => typeof value === 'string' && TYPE_SET.has(value);

/** Libellés lisibles pour l'onglet Analytics. */
export const TARGET_LABELS: Record<TrackTarget, string> = {
  header_logo: 'Logo (en-tête)',
  header_menu: 'Menu (en-tête)',
  header_reserve: 'Bouton « Réserver maintenant » (en-tête)',
  menu_link: 'Lien du menu',
  hero_collection: 'Bouton « Voir notre collection » (accueil)',
  hero_whatsapp: 'Bouton WhatsApp (accueil)',
  collection_link: 'Lien « Voir toute la collection »',
  dress_card: 'Carte d’une robe',
  carousel_dress: 'Robe du carrousel',
  reserve_request: 'Bouton « Demander cette réservation »',
  slider_prev: 'Curseur des robes : Précédente',
  slider_next: 'Curseur des robes : Suivante',
  about_link: 'Lien « Lire son histoire » (À propos)',
  steps_link: 'Lien « Voir le détail des règles »',
  whatsapp_page: 'WhatsApp (pages d’information)',
  whatsapp_final: 'WhatsApp (appel final de l’accueil)',
  whatsapp_footer: 'WhatsApp (pied de page)',
  whatsapp_contact: 'WhatsApp (page Contact)',
  whatsapp_reservation: 'WhatsApp après la demande de réservation',
  footer_link: 'Lien du pied de page',
  social_link: 'Réseau social',
  video_play: 'Lecture d’une vidéo (TikTok, YouTube, Instagram)',
  newsletter_submit: 'Inscription à la newsletter (pied de page)',
  header_cart: 'Icône du panier (en-tête)',
  cart_checkout: 'Bouton « Commander » du panier',
  dress_buy: 'Bouton « Acheter » (fiche robe)',
  dress_rent: 'Bouton « Louer » (fiche robe)',
  process_link: 'Bouton « Découvrir notre processus » (section Processus)',
  cta_reserve: 'Bouton « Réserver maintenant » (appel avant le contact)',
  cta_process: 'Bouton « Découvrir notre processus » (appel avant le contact)',
};

export const SCENE_LABELS: Record<SceneTarget, string> = {
  atelier_start: 'Ont commencé la scène « atelier »',
  atelier_half: 'Sont arrivés à la moitié',
  atelier_end: 'Sont allés jusqu’à la fin',
};

export const EVENT_LABELS: Record<StoredEventType, string> = {
  visit_start: 'Arrivée sur le site',
  page_view: 'Page vue',
  click: 'Bouton touché',
  scene: 'Scène vidéo « atelier »',
  dress_view: 'Fiche robe vue',
  dates_selected: 'Dates choisies',
  request_started: 'Formulaire de demande ouvert',
  request_submitted: 'Demande envoyée',
  deposit_paid: 'Acompte payé en ligne',
  video_play: 'Vidéo lue',
};

export const TRACK_API_PATH = '/api/v1/track';
export const TRACK_ARRIVAL_API_PATH = '/api/v1/track/arrival';
export const TRACK_FORGET_API_PATH = '/api/v1/track/forget';

/** Nom de l'événement navigateur par lequel un composant signale une étape du parcours (sans importer le traqueur). */
export const TRACK_BROWSER_EVENT = 'boutique:track';

export const VISITOR_COOKIE_NAME = 'boutique_vid';
/** Identifiant aléatoire : 32 caractères hexadécimaux (128 bits). */
export const VISITOR_KEY_PATTERN = /^[0-9a-f]{32}$/;

export const TRACK_LIMITS = { path: 200, utm: 40, referrerHost: 80, heartbeatMaxSeconds: 40 } as const;
export const TRACK_RATE_LIMIT = { limit: 300, windowSeconds: 600 } as const;
export const TRACK_BODY_MAX_BYTES = 2_000;

/** Pages jamais mesurées : back-office, API, commande, réservation et confirmation de demande (elle porte la référence LOC-…). */
export const NEVER_TRACKED_PREFIXES = ['/admin', '/api', '/commande', '/reservation'] as const;
