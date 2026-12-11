import { describe, expect, it } from 'vitest';
import { RESERVATION_EMAIL_TYPES } from '@/lib/rental/reservation-emails';
import { buildReservationEmail, depositSentence, type ReservationEmailData } from '@/server/services/reservation-email-templates';

// Gabarits des e-mails de la location (lot C) : échappement, aucune donnée inventée ni position GPS, règles de la caution, couleurs.
const data = (over: Partial<ReservationEmailData> = {}): ReservationEmailData => ({
  storeName: 'Crochet Fantaisie',
  reference: 'LOC-AB12',
  status: 'REQUESTED',
  customerName: 'Awa <b>Koné</b>',
  customerPhone: '+225 07 00 00 00 00',
  customerEmail: 'awa@example.com',
  occasion: 'Mariage',
  lines: [{ name: 'Robe Émeraude', reference: 'CF-01', size: 'M', rentalAmount: 25_000, depositAmount: 40_000 }],
  pickupAt: new Date('2027-03-11T15:00:00Z'),
  returnAt: new Date('2027-03-12T15:00:00Z'),
  commune: 'Bouaké',
  neighborhood: 'Commerce',
  address: 'Près de la <script>alert(1)</script> pharmacie',
  hasPosition: true,
  rentalNet: 25_000,
  discountAmount: 0,
  deliveryFee: null,
  downPayment: 12_500,
  depositTotal: 40_000,
  rentalOutstanding: 12_500,
  holdUntil: new Date('2027-03-03T10:00:00Z'),
  customerNote: 'Merci & à bientôt',
  latePercent: 10,
  latePerDay: 4_000,
  links: { request: 'https://crochetfantaisie.com/reservation/confirmation?ref=LOC-AB12', conditions: 'https://crochetfantaisie.com/conditions-de-location', collection: 'https://crochetfantaisie.com/collection', admin: 'https://crochetfantaisie.com/admin/reservations/res_1', sellerWhatsapp: 'https://wa.me/2250700000001', customerWhatsapp: 'https://wa.me/2250700000000' },
  canReply: true,
  ...over,
});
const payment = { amount: 12_500, detail: 'SasPay · net reçu 12 000 FCFA', transactionId: 'sp_1' };

describe('gabarits des e-mails de la location', () => {
  it('chaque type produit un sujet, un HTML et un texte, sans saisie non échappée', () => {
    for (const type of RESERVATION_EMAIL_TYPES) {
      const email = buildReservationEmail(type, data({ status: type === 'RESERVATION_THANKS_CUSTOMER' ? 'CLOSED' : 'CONFIRMED' }), payment);
      expect(email.subject.length).toBeGreaterThan(5);
      expect(email.subject).not.toMatch(/[\r\n]/);
      expect(email.html).not.toContain('<script>');
      expect(email.html).not.toContain('<b>Koné</b>');
      expect(email.text).toContain('LOC-AB12');
    }
  });
  it('jamais de coordonnées GPS : seulement « donnée » ou « non donnée » pour Leno’o', () => {
    const email = buildReservationEmail('RESERVATION_NEW_SELLER', data(), null);
    expect(email.html).toContain('donnée (voir la fiche)');
    expect(email.html).not.toMatch(/-?\d+\.\d{4,}/);
  });
  it('la caution se remet en main propre à la livraison, sans échéance', () => {
    const email = buildReservationEmail('RESERVATION_CONFIRMED_CUSTOMER', data({ status: 'CONFIRMED' }), null);
    expect(email.text).toContain(depositSentence(40_000));
    expect(email.text).not.toMatch(/au plus tard/);
  });
  it('rappel de livraison : le solde restant est dans le sujet ; tout réglé, il ne l’est plus', () => {
    expect(buildReservationEmail('RESERVATION_DELIVERY_EVE_CUSTOMER', data({ status: 'READY' }), null).subject).toMatch(/reste à régler/);
    expect(buildReservationEmail('RESERVATION_DELIVERY_EVE_CUSTOMER', data({ status: 'READY', rentalOutstanding: 0, deliveryFee: 0 }), null).subject).not.toMatch(/reste à régler/);
  });
  it('rappel de retour : aucune adresse de retour inventée', () => {
    const email = buildReservationEmail('RESERVATION_RETURN_REMINDER_CUSTOMER', data({ status: 'PICKED_UP' }), null);
    expect(email.text).toContain('se confirment sur WhatsApp');
    expect(email.text).toContain('10 % de la caution par jour');
  });
  it('sans adresse du site, aucun lien n’est fabriqué ; un lien non http est refusé', () => {
    const links = { request: null, conditions: null, collection: null, admin: null, sellerWhatsapp: 'javascript:alert(1)', customerWhatsapp: null };
    const email = buildReservationEmail('RESERVATION_RECEIVED_CUSTOMER', data({ links }), null);
    expect(email.html).not.toContain('href="javascript');
    expect(email.html).not.toContain('Voir ma demande');
  });
  it('l’or champagne n’est jamais une couleur de texte sur fond clair', () => {
    const email = buildReservationEmail('RESERVATION_RECEIVED_CUSTOMER', data(), null);
    expect(email.html).not.toMatch(/(?<!background:)(?<!border-bottom:3px solid )color:#C5A15B/i);
    expect(email.html).toContain('#0C2014');
  });
});
