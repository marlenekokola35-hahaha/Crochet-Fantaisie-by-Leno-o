// Constantes du back-office des réservations (CDC §7.1, §19.4, étape 6).

export const ADMIN_RESERVATIONS_PATH = '/admin/reservations';
export const ADMIN_RESERVATIONS_API_PATH = '/api/v1/admin/reservations';
export const ADMIN_CREATIONS_PATH = '/admin/creations';
export const ADMIN_CREATIONS_API_PATH = '/api/v1/admin/creations';
export const ADMIN_PLANNING_PATH = '/admin/calendrier';
export const ADMIN_BLOCKS_API_PATH = '/api/v1/admin/blocages';
export const ADMIN_PAYMENT_NUMBERS_PATH = '/admin/parametres/paiements';
export const ADMIN_PAYMENT_NUMBERS_API_PATH = '/api/v1/admin/payment-numbers';
// Étape 7 : réglages de la location, exports, tâche d'expiration.
export const ADMIN_RENTAL_SETTINGS_PATH = '/admin/parametres/location';
export const ADMIN_RENTAL_SETTINGS_API_PATH = '/api/v1/admin/rental-settings';
export const ADMIN_EXPORTS_PATH = '/admin/exports';
export const ADMIN_EXPORT_RESERVATIONS_API_PATH = '/api/v1/admin/exports/reservations';
export const CRON_RESERVATIONS_PATH = '/api/cron/reservations';

/** Garde-fous de l'export : au-delà, on demande de réduire la période (un fichier de plusieurs milliers de lignes n'a plus d'usage au téléphone). */
export const EXPORT_MAX_ROWS = 2000;
export const EXPORT_MAX_DAYS = 366;

export const reservationAdminPath = (id: string): string => `${ADMIN_RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
export const creationAdminPath = (id: string): string => `${ADMIN_CREATIONS_PATH}/${encodeURIComponent(id)}`;

export const ADMIN_PAGE_SIZE = 20;

/** Types de pièce d'identité vérifiée en main propre (P-05) : le TYPE seulement, jamais de copie ni de numéro. */
export const ID_TYPES = ['CNI', 'PASSPORT', 'DRIVING_LICENSE', 'OTHER'] as const;
export type IdTypeValue = (typeof ID_TYPES)[number];
export const ID_TYPE_LABELS: Record<IdTypeValue, string> = {
  CNI: 'Carte nationale d’identité',
  PASSPORT: 'Passeport',
  DRIVING_LICENSE: 'Permis de conduire',
  OTHER: 'Autre pièce',
};

/** Filtres de la liste des réservations : paramètre d'adresse → statuts. */
export const RESERVATION_FILTERS = {
  'a-traiter': ['REQUESTED'],
  confirmees: ['CONFIRMED', 'IN_PRODUCTION', 'READY'],
  livrees: ['PICKED_UP'],
  rendues: ['RETURNED'],
  terminees: ['CLOSED', 'EXPIRED', 'CANCELLED'],
} as const;
export type ReservationFilterKey = keyof typeof RESERVATION_FILTERS;
export const RESERVATION_FILTER_LABELS: Record<ReservationFilterKey, string> = {
  'a-traiter': 'À traiter',
  confirmees: 'Confirmées',
  livrees: 'Livrées',
  rendues: 'Rendues',
  terminees: 'Terminées',
};

/** Action d'audit (AdminAuditLog.action) : préfixe commun, une valeur par geste sensible (CDC §7.2). */
export const RENTAL_AUDIT_ACTIONS = [
  'reservation.transition',
  'reservation.payment',
  'reservation.payment.void',
  'reservation.adjust',
  'reservation.checks',
  'reservation.cancel',
  'reservation.inspection',
  'reservation.settle',
  'reservation.extend-hold',
  'reservation.contract',
  'block.create',
  'block.delete',
  'creation.create',
  'creation.transition',
  'creation.payment',
  'creation.payment.void',
  'creation.cancel',
  'settings.payment-numbers',
  'settings.rental',
  'export.reservations',
  'hold.expire',
  'reservation.online-payment',
  'reservation.online-payment.review',
  'video.added', // lot D : vidéo ou lien ajouté (emplacement, source, fournisseur)
  'video.removed', // lot D : vidéo ou lien retiré
  'newsletter.campaign', // lot F : campagne lancée (identifiant, nombre de destinataires)
] as const;
export type RentalAuditAction = (typeof RENTAL_AUDIT_ACTIONS)[number];
