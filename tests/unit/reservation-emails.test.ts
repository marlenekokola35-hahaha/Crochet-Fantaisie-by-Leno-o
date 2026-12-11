import { describe, expect, it } from 'vitest';
import {
  customerRecipient,
  emailRows,
  isCustomerReservationEmail,
  isReservationEmailType,
  newRequestEmails,
  parseReservationEmailKey,
  reminderWindow,
  RESERVATION_CUSTOMER_EMAIL_TYPES,
  RESERVATION_EMAIL_TYPES,
  reservationEmailKey,
  sellerRecipient,
  staleReason,
} from '@/lib/rental/reservation-emails';

// Règles pures des e-mails de la location (lot C) : destinataires, clés anti-doublon, fenêtre des rappels, pertinence à l'envoi.
const NOW = new Date('2027-03-10T06:00:00Z');

describe('destinataires', () => {
  it('écrit à la cliente seulement si sa fiche a une adresse valide et n’est pas anonymisée', () => {
    expect(customerRecipient({ email: ' awa@example.com ', anonymizedAt: null })).toBe('awa@example.com');
    expect(customerRecipient({ email: null, anonymizedAt: null })).toBeNull();
    expect(customerRecipient({ email: 'pas-une-adresse', anonymizedAt: null })).toBeNull();
    expect(customerRecipient({ email: 'awa@example.com', anonymizedAt: NOW })).toBeNull();
    expect(customerRecipient(null)).toBeNull();
  });
  it('une adresse d’alerte vide ou invalide ne bloque rien : pas d’alerte', () => {
    expect(sellerRecipient('lenoo@example.com')).toBe('lenoo@example.com');
    expect(sellerRecipient('')).toBeNull();
    expect(sellerRecipient(undefined)).toBeNull();
  });
});

describe('clés et lignes', () => {
  it('une clé par réservation et par type, plus l’identifiant du paiement pour les alertes de paiement', () => {
    expect(reservationEmailKey('LOC-AB12', 'RESERVATION_CONFIRMED_CUSTOMER')).toBe('LOC-AB12:RESERVATION_CONFIRMED_CUSTOMER');
    expect(reservationEmailKey('LOC-AB12', 'RESERVATION_DOWN_PAYMENT_SELLER', 'pay 1')).toBe('LOC-AB12:RESERVATION_DOWN_PAYMENT_SELLER:pay1');
    expect(reservationEmailKey('LOC-AB12', 'RESERVATION_PAYMENT_REVIEW_SELLER', 'x'.repeat(500)).length).toBeLessThan(200);
  });
  it('relit une clé ; une clé de commande n’est pas une clé de réservation', () => {
    expect(parseReservationEmailKey('LOC-AB12:RESERVATION_DOWN_PAYMENT_SELLER:pay_1')).toEqual({ reference: 'LOC-AB12', type: 'RESERVATION_DOWN_PAYMENT_SELLER', discriminator: 'pay_1' });
    expect(parseReservationEmailKey('LOC-AB12:RESERVATION_THANKS_CUSTOMER')?.discriminator).toBeNull();
    expect(parseReservationEmailKey('CMD-1:NEW_ORDER_SELLER')).toBeNull();
  });
  it('nouvelle demande : alerte à Leno’o et accusé à la cliente ; sans adresse, la ligne n’est pas créée', () => {
    const emails = newRequestEmails({ reservationId: 'res_1', reference: 'LOC-AB12', sellerEmail: 'lenoo@example.com', customerEmail: null });
    const rows = emailRows(emails, NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'RESERVATION_NEW_SELLER', reservationId: 'res_1', toEmail: 'lenoo@example.com', dedupeKey: 'LOC-AB12:RESERVATION_NEW_SELLER', nextAttemptAt: NOW });
  });
  it('les types se reconnaissent, et ceux de la cliente se distinguent de ceux de Leno’o', () => {
    expect(RESERVATION_EMAIL_TYPES).toHaveLength(8);
    expect(RESERVATION_EMAIL_TYPES.every(isReservationEmailType)).toBe(true);
    expect(isReservationEmailType('NEW_ORDER_SELLER')).toBe(false);
    expect(RESERVATION_CUSTOMER_EMAIL_TYPES.every((type) => type.endsWith('_CUSTOMER') && isCustomerReservationEmail(type))).toBe(true);
    expect(isCustomerReservationEmail('RESERVATION_NEW_SELLER')).toBe(false);
  });
});

describe('fenêtre des rappels (un passage par jour, 6 h à Abidjan)', () => {
  it('va de maintenant à la fin de demain : la veille pour demain, le matin même pour un rendez-vous manqué la veille', () => {
    const { from, to } = reminderWindow(NOW);
    expect(from).toEqual(NOW);
    expect(to).toEqual(new Date('2027-03-12T00:00:00Z'));
  });
});

describe('pertinence au moment de l’envoi', () => {
  const base = { pickupAt: new Date('2027-03-11T15:00:00Z'), returnAt: new Date('2027-03-12T15:00:00Z') };
  it('les alertes à Leno’o partent toujours', () => {
    expect(staleReason('RESERVATION_NEW_SELLER', { ...base, status: 'EXPIRED' }, NOW)).toBeNull();
  });
  it('pas de confirmation pour une demande annulée ou expirée', () => {
    expect(staleReason('RESERVATION_CONFIRMED_CUSTOMER', { ...base, status: 'CANCELLED' }, NOW)).toMatch(/Plus d’actualité/);
    expect(staleReason('RESERVATION_CONFIRMED_CUSTOMER', { ...base, status: 'CONFIRMED' }, NOW)).toBeNull();
  });
  it('pas de rappel de livraison après l’heure, ni si la robe est déjà livrée', () => {
    expect(staleReason('RESERVATION_DELIVERY_EVE_CUSTOMER', { ...base, status: 'READY' }, NOW)).toBeNull();
    expect(staleReason('RESERVATION_DELIVERY_EVE_CUSTOMER', { ...base, status: 'PICKED_UP' }, NOW)).not.toBeNull();
    expect(staleReason('RESERVATION_DELIVERY_EVE_CUSTOMER', { ...base, status: 'READY' }, new Date('2027-03-11T16:00:00Z'))).not.toBeNull();
  });
  it('rappel de retour seulement pour une robe chez la cliente, avant l’heure ; remerciement seulement après la clôture', () => {
    expect(staleReason('RESERVATION_RETURN_REMINDER_CUSTOMER', { ...base, status: 'PICKED_UP' }, NOW)).toBeNull();
    expect(staleReason('RESERVATION_RETURN_REMINDER_CUSTOMER', { ...base, status: 'RETURNED' }, NOW)).not.toBeNull();
    expect(staleReason('RESERVATION_THANKS_CUSTOMER', { ...base, status: 'CLOSED' }, NOW)).toBeNull();
    expect(staleReason('RESERVATION_THANKS_CUSTOMER', { ...base, status: 'RETURNED' }, NOW)).not.toBeNull();
  });
});
