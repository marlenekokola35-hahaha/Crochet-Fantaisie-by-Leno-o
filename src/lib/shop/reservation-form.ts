import { createIdempotencyKey } from '@/lib/shop/checkout-form';
import type { DeliveryPosition } from '@/lib/rental/delivery-position';
import { DEFAULT_DIAL_CODE } from '@/lib/shop/phone';
import type { ReservationPayload } from '@/lib/validation/reservation.schema';

// Logique pure du formulaire de réservation (modal #reserver) : valeurs, charge utile, erreurs. Rien ici ne touche au DOM.

export { createIdempotencyKey };

export interface ReservationValues {
  /** Heure de livraison « HH:MM » ; le retour a lieu à la même heure (RM-06). */
  pickupTime: string;
  occasion: string;
  /** « Nom complet » : nom et prénom. */
  fullName: string;
  /** Indicatif du pays, TAPÉ librement (chiffres seulement ; 225 par défaut). */
  dialCode: string;
  phone: string;
  email: string;
  /** Commune puis quartier : deux niveaux (décision du 7 déc. 2026). */
  commune: string;
  neighborhood: string;
  address: string;
  /** Position GPS facultative, capturée par le bouton « Utiliser ma position ». */
  deliveryPosition: DeliveryPosition | null;
  customerNote: string;
  termsAccepted: boolean;
  infoConfirmed: boolean;
  /** Champ piège : doit rester vide. */
  companyFax: string;
}

/** Champs affichables, dans l'ordre de la page (sert à donner le focus au premier champ invalide). */
export const RESERVATION_FIELDS = ['pickupTime', 'occasion', 'fullName', 'phone', 'email', 'commune', 'neighborhood', 'address', 'deliveryLatitude', 'customerNote', 'termsAccepted', 'infoConfirmed'] as const;
export type ReservationField = (typeof RESERVATION_FIELDS)[number];
export type ReservationErrors = Partial<Record<ReservationField, string>>;

export const emptyReservationValues = (pickupTime = '10:00'): ReservationValues => ({
  pickupTime,
  occasion: '',
  fullName: '',
  dialCode: DEFAULT_DIAL_CODE,
  phone: '',
  email: '',
  commune: '',
  neighborhood: '',
  address: '',
  deliveryPosition: null,
  customerNote: '',
  termsAccepted: false,
  infoConfirmed: false,
  companyFax: '',
});

export interface BookingChoice {
  variantIds: readonly string[];
  /** « AAAA-MM-JJ » */
  pickupDay: string;
  slots: number;
}

/** Charge utile envoyée au serveur : identifiants, dates et coordonnées, JAMAIS de prix ni de total (RM-02). */
export function buildReservationPayload(values: ReservationValues, choice: BookingChoice, idempotencyKey: string): ReservationPayload {
  return {
    idempotencyKey,
    items: choice.variantIds.map((variantId) => ({ variantId })),
    mode: 'EVENT',
    pickupDay: choice.pickupDay,
    pickupTime: values.pickupTime,
    slots: choice.slots,
    occasion: values.occasion,
    fullName: values.fullName,
    phoneDialCode: values.dialCode,
    phone: values.phone,
    email: values.email,
    commune: values.commune,
    neighborhood: values.neighborhood,
    address: values.address,
    deliveryLatitude: values.deliveryPosition?.latitude ?? null,
    deliveryLongitude: values.deliveryPosition?.longitude ?? null,
    customerNote: values.customerNote,
    termsAccepted: values.termsAccepted,
    infoConfirmed: values.infoConfirmed,
    companyFax: values.companyFax,
  };
}

/**
 * Erreurs de zod (navigateur) ou du serveur → un message par champ. Ce qui ne correspond à aucun champ du formulaire
 * (dates, robes, clé de demande) devient un message général.
 */
export function toReservationErrors(fields: Record<string, string[] | undefined> | undefined): { errors: ReservationErrors; general: string | null } {
  const errors: ReservationErrors = {};
  let general: string | null = null;
  for (const [name, messages] of Object.entries(fields ?? {})) {
    const message = messages?.[0];
    if (!message) continue;
    if ((RESERVATION_FIELDS as readonly string[]).includes(name)) errors[name as ReservationField] = message;
    else general ??= message;
  }
  return { errors, general };
}

export function firstInvalidReservationField(errors: ReservationErrors): ReservationField | null {
  return RESERVATION_FIELDS.find((field) => errors[field] !== undefined) ?? null;
}

/**
 * Signature de ce qui identifie UNE demande pour l'idempotence : si elle change (autres dates, autre robe, autre heure, autre numéro),
 * c'est une autre demande et la clé repart de zéro (sinon le serveur répondrait « déjà envoyée avec d'autres informations »).
 */
export const requestSignature = (choice: BookingChoice, values: Pick<ReservationValues, 'pickupTime' | 'dialCode' | 'phone'>): string =>
  [choice.variantIds.join(','), choice.pickupDay, choice.slots, values.pickupTime, values.dialCode, values.phone].join('|');

/** Identifiant du contrôle d'un champ (label, message d'erreur, focus). `companyFax` est le champ piège. */
export const controlIdFor = (prefix: string, field: ReservationField | 'companyFax'): string => `${prefix}-${field}`;
