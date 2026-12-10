import { describe, expect, it } from 'vitest';
import { formatDay, formatHour, formatShortDay } from '@/lib/rental/format';
import { buildReservationMessage, buildRequestMessage, requestLink, reservationLink, type RequestRecap } from '@/lib/shop/rental-message';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);
const dress = { storeName: 'Crochet Fantaisie', dressName: 'Robe Aurore', reference: 'R001', size: '38' };

describe('dates en français (fuseau Africa/Abidjan)', () => {
  it('jour, jour court et heure', () => {
    expect(formatDay(at('11-29T10:00'))).toBe('29 novembre 2026');
    expect(formatShortDay(at('11-29T10:00'))).toBe('29 novembre');
    expect(formatHour(at('11-29T10:00'))).toBe('10 h');
    expect(formatHour(at('11-29T10:30'))).toBe('10 h 30');
  });
});

describe('message WhatsApp de la fiche robe', () => {
  const dates = { pickupDay: at('11-29T00:00'), pickupFrom: at('11-29T10:00'), returnDay: at('11-30T00:00'), slots: 1 };

  it('réservation : livraison à partir de l’heure proposée, retour, durée en heures, quartier à compléter', () => {
    const message = buildReservationMessage(dress, dates);
    expect(message.includes('la robe Robe Aurore (R001), taille 38')).toBe(true);
    expect(message.includes('livraison le 29 novembre 2026 à partir de 10 h')).toBe(true);
    expect(message.includes('retour le 30 novembre 2026 (24 h)')).toBe(true);
    expect(message.includes('Mon quartier à Bouaké : ')).toBe(true);
  });

  it('lien wa.me avec le numéro international ; sans numéro configuré, aucun lien', () => {
    const link = reservationLink('+2250153505327', dress, dates);
    expect(link !== null && link.startsWith('https://wa.me/2250153505327?text=')).toBe(true);
    expect(reservationLink('À configurer', dress, dates)).toBe(null);
    expect(reservationLink(null, dress, dates)).toBe(null);
  });
});

describe('message WhatsApp d’une demande enregistrée (RM-15, RM-40)', () => {
  const recap: RequestRecap = {
    storeName: 'Crochet Fantaisie',
    reference: 'LOC-7K3M9QXP',
    customerName: 'Awa Koné',
    phone: '+225 07 00 00 00 00',
    pickupAt: at('12-20T10:00'),
    returnAt: at('12-21T10:00'),
    slots: 1,
    lines: [{ name: 'Robe Aurore', reference: 'R001', size: '38' }],
    rentalTotal: 25000,
    downPayment: 12500,
    depositTotal: 40000,
    neighborhood: 'Commerce',
    address: 'Rue du marché',
  };

  it('porte la référence, la robe, les dates, l’adresse, les montants et la question de paiement', () => {
    const message = buildRequestMessage(recap);
    expect(message.includes('ma demande de réservation LOC-7K3M9QXP')).toBe(true);
    expect(message.includes('Robe Aurore (R001), taille 38')).toBe(true);
    expect(message.includes('Livraison : 20 décembre 2026 à 10 h')).toBe(true);
    expect(message.includes('Retour : 21 décembre 2026 à 10 h (24 h)')).toBe(true);
    expect(message.includes('Commerce, Rue du marché')).toBe(true);
    expect(message.includes('Acompte :')).toBe(true);
    expect(message.includes('Caution :')).toBe(true);
    expect(message.includes('Awa Koné · +225 07 00 00 00 00')).toBe(true);
    expect(message.includes('modalités de paiement')).toBe(true);
  });

  it('plusieurs robes : « Robes » au pluriel, toutes listées', () => {
    const message = buildRequestMessage({ ...recap, lines: [...recap.lines, { name: 'Robe Dorée', reference: 'R002', size: 'Standard' }] });
    expect(message.includes('Robes : ')).toBe(true);
    expect(message.includes('Robe Dorée (R002)')).toBe(true);
  });

  it('jamais de numéro de paiement dans le message (RM-26)', () => {
    expect(buildRequestMessage(recap).toLowerCase()).not.toContain('wave');
  });

  it('le lien WhatsApp encode le message ; sans numéro valide : null', () => {
    const url = requestLink('+225 07 00 00 00 00', recap);
    expect(url?.startsWith('https://wa.me/')).toBe(true);
    expect(url?.includes(encodeURIComponent('LOC-7K3M9QXP'))).toBe(true);
    expect(requestLink(null, recap)).toBeNull();
  });
});

describe('message de demande : commune (maj 9)', () => {
  const recap = {
    storeName: 'Crochet Fantaisie',
    reference: 'LOC-7K3M9QXP',
    customerName: 'Awa Koné',
    phone: '+225 07 00 00 00 00',
    pickupAt: new Date('2026-12-20T10:00:00Z'),
    returnAt: new Date('2026-12-21T10:00:00Z'),
    slots: 1,
    lines: [{ name: 'Robe Aurore', reference: 'R001', size: '38' }],
    rentalTotal: 25000,
    downPayment: 12500,
    depositTotal: 40000,
    neighborhood: 'Commerce',
    address: 'Rue du marché',
  };

  it('place la commune avant le quartier et l’adresse', () => {
    const message = buildRequestMessage({ ...recap, commune: 'Bouaké' });
    expect(message.includes('Adresse à Bouaké : Bouaké, Commerce, Rue du marché')).toBe(true);
  });

  it('sans commune (ancienne demande), le message reste « quartier, adresse »', () => {
    const message = buildRequestMessage(recap);
    expect(message.includes('Adresse à Bouaké : Commerce, Rue du marché')).toBe(true);
  });
});
