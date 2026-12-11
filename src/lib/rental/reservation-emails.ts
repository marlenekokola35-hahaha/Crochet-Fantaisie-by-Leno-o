import type { ReservationStatusValue } from '@/lib/constants/reservation';
import { DAY_MS } from './rules';

// E-mails de la location (plan, étape 9, lot C). Règles PURES : quels e-mails existent, à qui ils partent, leur clé anti-doublon,
// quand partent les rappels et quand un e-mail n'a plus lieu d'être. WhatsApp reste le canal principal (P-06) : un e-mail s'ajoute,
// il ne remplace rien, et une réservation ne dépend JAMAIS d'un e-mail (file `EmailNotification`, envoi après coup, reprise).

/** Les valeurs sont celles de l'enum Prisma `EmailType`. */
export const RESERVATION_SELLER_EMAIL_TYPES = [
  'RESERVATION_NEW_SELLER', // nouvelle demande arrivée par le site
  'RESERVATION_DOWN_PAYMENT_SELLER', // acompte payé EN LIGNE (une saisie de Leno'o ne lui écrit pas)
  'RESERVATION_PAYMENT_REVIEW_SELLER', // paiement en ligne reçu mais non enregistré : à vérifier
] as const;

export const RESERVATION_CUSTOMER_EMAIL_TYPES = [
  'RESERVATION_RECEIVED_CUSTOMER', // accusé de réception de la demande
  'RESERVATION_CONFIRMED_CUSTOMER', // acompte reçu : réservation confirmée
  'RESERVATION_DELIVERY_EVE_CUSTOMER', // rappel de la livraison, avec le solde restant
  'RESERVATION_RETURN_REMINDER_CUSTOMER', // rappel du retour de la robe
  'RESERVATION_THANKS_CUSTOMER', // remerciement après la clôture
] as const;

export const RESERVATION_EMAIL_TYPES = [...RESERVATION_SELLER_EMAIL_TYPES, ...RESERVATION_CUSTOMER_EMAIL_TYPES] as const;

export type ReservationSellerEmailType = (typeof RESERVATION_SELLER_EMAIL_TYPES)[number];
export type ReservationCustomerEmailType = (typeof RESERVATION_CUSTOMER_EMAIL_TYPES)[number];
export type ReservationEmailType = (typeof RESERVATION_EMAIL_TYPES)[number];

export const isReservationEmailType = (type: string): type is ReservationEmailType => (RESERVATION_EMAIL_TYPES as readonly string[]).includes(type);
export const isCustomerReservationEmail = (type: string): type is ReservationCustomerEmailType => (RESERVATION_CUSTOMER_EMAIL_TYPES as readonly string[]).includes(type);

// ---------------------------------------------------------------------------
// Destinataires
// ---------------------------------------------------------------------------

const EMAIL_SHAPE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const MAX_EMAIL_LENGTH = 254;

const usable = (value: string | null | undefined): string | null => {
  const email = value?.trim();
  return email && email.length <= MAX_EMAIL_LENGTH && EMAIL_SHAPE.test(email) ? email : null;
};

/**
 * Adresse de la cliente : celle de sa fiche (la plus récente qu'elle a donnée, RM-17), jamais une adresse déduite. Aucune adresse, ou
 * fiche anonymisée : pas d'e-mail, et la réservation suit son cours normalement.
 */
export function customerRecipient(customer: { email: string | null; anonymizedAt: Date | null } | null | undefined): string | null {
  if (!customer || customer.anonymizedAt) return null;
  return usable(customer.email);
}

/** Adresse de Leno'o : « E-mail qui reçoit les alertes » des paramètres. Vide ou invalide : pas d'alerte (rien n'est bloqué). */
export const sellerRecipient = (notificationEmail: string | null | undefined): string | null => usable(notificationEmail);

// ---------------------------------------------------------------------------
// File d'attente
// ---------------------------------------------------------------------------

export interface QueuedReservationEmail {
  type: ReservationEmailType;
  reservationId: string;
  reference: string;
  /** null : personne à qui écrire, la ligne n'est pas créée. */
  toEmail: string | null;
  /** Distingue deux e-mails du même type pour une réservation (identifiant de la transaction en ligne). */
  discriminator?: string;
}

const MAX_DISCRIMINATOR_LENGTH = 120;

/**
 * Clé anti-doublon (`EmailNotification.dedupeKey`, unique) : UN e-mail par réservation et par type (par transaction pour les alertes de
 * paiement). Une confirmation rejouée, un webhook reçu deux fois ou deux passages de la tâche quotidienne ne créent pas deux e-mails.
 */
export function reservationEmailKey(reference: string, type: ReservationEmailType, discriminator?: string): string {
  const suffix = discriminator ? `:${discriminator.replace(/\s+/g, '').slice(0, MAX_DISCRIMINATOR_LENGTH)}` : '';
  return `${reference}:${type}${suffix}`;
}

/** Relit une clé : la référence, le type et l'éventuel discriminant (identifiant du paiement). null si la clé n'est pas d'une réservation. */
export function parseReservationEmailKey(key: string): { reference: string; type: ReservationEmailType; discriminator: string | null } | null {
  const [reference, type, ...rest] = key.split(':');
  if (!reference || !type || !isReservationEmailType(type)) return null;
  return { reference, type, discriminator: rest.length > 0 ? rest.join(':') : null };
}

/** Lignes à créer : seulement celles qui ont un destinataire. */
export function emailRows(emails: readonly QueuedReservationEmail[], now: Date): Array<{ type: ReservationEmailType; reservationId: string; toEmail: string; dedupeKey: string; nextAttemptAt: Date }> {
  return emails.flatMap((email) =>
    email.toEmail ? [{ type: email.type, reservationId: email.reservationId, toEmail: email.toEmail, dedupeKey: reservationEmailKey(email.reference, email.type, email.discriminator), nextAttemptAt: now }] : [],
  );
}

/** Nouvelle demande : alerte à Leno'o et accusé de réception à la cliente (si elle a une adresse). */
export function newRequestEmails(input: { reservationId: string; reference: string; sellerEmail: string | null; customerEmail: string | null }): QueuedReservationEmail[] {
  return [
    { type: 'RESERVATION_NEW_SELLER', reservationId: input.reservationId, reference: input.reference, toEmail: input.sellerEmail },
    { type: 'RESERVATION_RECEIVED_CUSTOMER', reservationId: input.reservationId, reference: input.reference, toEmail: input.customerEmail },
  ];
}

// ---------------------------------------------------------------------------
// Rappels (tâche quotidienne, 6 h à Abidjan : UTC+0 toute l'année, les jours UTC sont donc les jours d'Abidjan)
// ---------------------------------------------------------------------------

export const DELIVERY_REMINDER_STATUSES = ['CONFIRMED', 'IN_PRODUCTION', 'READY'] as const;
export const RETURN_REMINDER_STATUSES = ['PICKED_UP'] as const;

const startOfDay = (date: Date): number => Math.floor(date.getTime() / DAY_MS) * DAY_MS;

/**
 * Fenêtre des rappels : de maintenant à la fin de DEMAIN. La tâche passe une fois par jour (Vercel Hobby) : un rendez-vous de demain reçoit
 * son rappel la veille ; un rendez-vous d'aujourd'hui qui n'en a pas encore eu (réservation confirmée après le passage d'hier, ou robe
 * livrée hier pour une location de 24 h) le reçoit le matin même. La clé anti-doublon garantit un seul rappel par réservation.
 */
export function reminderWindow(now: Date): { from: Date; to: Date } {
  return { from: now, to: new Date(startOfDay(now) + 2 * DAY_MS) };
}

// ---------------------------------------------------------------------------
// Pertinence au moment de l'envoi (un e-mail peut attendre une reprise : la réservation a pu changer entre-temps)
// ---------------------------------------------------------------------------

/** null : l'e-mail a encore du sens ; sinon la raison de ne pas l'envoyer (stockée comme dernière erreur, jamais renvoyée en boucle). */
export function staleReason(type: ReservationEmailType, reservation: { status: ReservationStatusValue; pickupAt: Date; returnAt: Date }, now: Date): string | null {
  const ended = reservation.status === 'EXPIRED' || reservation.status === 'CANCELLED';
  switch (type) {
    case 'RESERVATION_NEW_SELLER':
    case 'RESERVATION_DOWN_PAYMENT_SELLER':
    case 'RESERVATION_PAYMENT_REVIEW_SELLER':
      return null; // Leno'o doit savoir, même si la demande a expiré depuis
    case 'RESERVATION_RECEIVED_CUSTOMER':
    case 'RESERVATION_CONFIRMED_CUSTOMER':
      return ended ? 'Plus d’actualité : la réservation est expirée ou annulée.' : null;
    case 'RESERVATION_DELIVERY_EVE_CUSTOMER':
      if (!(DELIVERY_REMINDER_STATUSES as readonly string[]).includes(reservation.status)) return 'Plus d’actualité : la robe n’est plus en attente de livraison.';
      return reservation.pickupAt.getTime() <= now.getTime() ? 'Plus d’actualité : l’heure de la livraison est passée.' : null;
    case 'RESERVATION_RETURN_REMINDER_CUSTOMER':
      if (reservation.status !== 'PICKED_UP') return 'Plus d’actualité : la robe n’est plus chez la cliente.';
      return reservation.returnAt.getTime() <= now.getTime() ? 'Plus d’actualité : l’heure du retour est passée.' : null;
    case 'RESERVATION_THANKS_CUSTOMER':
      return reservation.status === 'CLOSED' ? null : 'Plus d’actualité : la réservation n’est pas clôturée.';
  }
}
