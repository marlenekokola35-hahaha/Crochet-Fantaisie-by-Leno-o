// Constantes de la demande de réservation (CDC §3.4 : RM-15 à RM-20). Une seule source pour les limites de saisie,
// les formats et les limites anti-abus, partagée par le formulaire (confort) et le serveur (vérité).

/**
 * Référence publique : « LOC- » + 8 caractères de l'alphabet de Crockford (sans I, L, O, U : pas de confusion à l'oral ni dans un
 * message WhatsApp). Comme pour Meëra (RM-13), huit caractères et non six : la référence ouvre la page de confirmation, qui montre le
 * nom et l'adresse de la cliente ; 32^8 ≈ 1,1 × 10^12 la rend non devinable.
 */
export const RESERVATION_REFERENCE_PATTERN = /^LOC-[0-9A-HJKMNP-TV-Z]{8}$/;
/** Commande de création (étape 6, RM-53) : une référence à part. */
export const CREATION_REFERENCE_PATTERN = /^CRE-[0-9A-HJKMNP-TV-Z]{8}$/;

export const RESERVATION_LIMITS = {
  fullName: 120,
  email: 120,
  phone: 30,
  occasion: 60,
  commune: 80,
  neighborhood: 80,
  address: 300,
  note: 500,
} as const;

/**
 * Position GPS de la demande (bouton « Utiliser ma position »). Décision de Leno'o du 7 déc. 2026 : FACULTATIVE.
 * `true` l'exigerait avant l'envoi de la demande. Une position incomplète ou invalide est toujours refusée.
 */
export const DELIVERY_POSITION_REQUIRED = false;

/** Robes d'une même demande (D-20). Cinq robes au lancement : une cliente ne peut pas en demander plus que la collection. */
export const MAX_RESERVATION_LINES = 5;

/** Durée maximale d'une demande en ligne, en tranches de 24 h (même plafond que le calendrier, DEFAULT_CAP_SLOTS). */
export const MAX_RENTAL_SLOTS = 30;

/**
 * Modes de location acceptés en ligne. Seul l'événement (tranches de 24 h) l'est pour l'instant : les formules photographe
 * (forfait shooting, demi-journée) attendent leurs montants (P-11, ❓) et la page /photographes (étape 8).
 */
export const RENTAL_MODES = ['EVENT'] as const;
export type RentalModeValue = (typeof RENTAL_MODES)[number];

/** Occasions proposées dans le formulaire (RM-20). Le champ reste libre : la liste n'est qu'une aide à la saisie. */
export const OCCASIONS = ['Mariage', 'Anniversaire', 'Gala', 'Cérémonie', 'Soirée', 'Autre'] as const;

/** Statuts d'une réservation (CDC §3.5) : mêmes valeurs que l'enum Prisma `ReservationStatus` (un test le vérifie). */
export const RESERVATION_STATUSES = ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CLOSED', 'EXPIRED', 'CANCELLED'] as const;
export type ReservationStatusValue = (typeof RESERVATION_STATUSES)[number];

/** Une demande expirée ou annulée ne bloque plus la robe : la page de confirmation le dit et masque le bouton WhatsApp. */
export const INACTIVE_RESERVATION_STATUSES: readonly ReservationStatusValue[] = ['EXPIRED', 'CANCELLED'];

/**
 * Limites anti-abus. Une demande non payée bloque la robe jusqu'à 48 h (RM-13, RM-51) : la limitation de débit de Meëra s'applique
 * donc à la création. Le plafond par IP reste large (réseaux mobiles : beaucoup de clientes partagent la même adresse publique).
 */
export const RESERVATION_RATE_LIMITS = {
  perIp: { limit: 10, windowSeconds: 600 },
  perPhone: { limit: 5, windowSeconds: 3600 },
  quotePerIp: { limit: 60, windowSeconds: 600 },
  confirmationPerIp: { limit: 30, windowSeconds: 600 },
} as const;

export const RESERVATION_API_PATH = '/api/v1/reservations';
export const RESERVATION_QUOTE_API_PATH = '/api/v1/reservations/devis';
