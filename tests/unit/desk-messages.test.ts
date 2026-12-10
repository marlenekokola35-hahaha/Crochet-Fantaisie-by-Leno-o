import { describe, expect, it } from 'vitest';
import { buildMessage, messageLink, messagesFor, parsePaymentNumbers, type MessageContext } from '@/lib/rental/desk/messages';

const flat = (text: string): string => text.replace(/[\u202f\u00a0]/g, ' ');

const ctx: MessageContext = {
  storeName: 'Crochet Fantaisie by Leno’o',
  customerName: 'Awa Koné',
  customerPhone: '+2250700000000',
  reference: 'LOC-7K3M9QXP',
  lines: [{ name: 'Robe Émeraude', reference: 'R001', size: '38' }],
  pickupAt: new Date('2027-03-12T10:00:00Z'),
  returnAt: new Date('2027-03-13T10:00:00Z'),
  address: 'Commerce, rue 12',
  downPayment: 12_500,
  rentalOutstanding: 13_000,
  depositTotal: 40_000,
  depositOutstanding: 40_000,
  depositDueAt: new Date('2027-02-26T10:00:00Z'),
  holdUntil: new Date('2027-02-01T10:00:00Z'),
  paymentNumbers: [{ label: 'Wave', number: '+225 01 53 50 53 27' }],
  latePercent: 10,
  latePerDay: 4_000,
  refunded: 36_000,
  withheld: [{ label: 'Pénalité de retard', amount: 4_000, note: 'Retard de 1 jour' }],
};

describe('messages WhatsApp d’étape (RM-41)', () => {
  it('chaque message porte la référence de la réservation', () => {
    for (const key of ['confirmation', 'deposit-reminder', 'delivery-eve', 'return-reminder', 'deposit-refunded'] as const) {
      expect(buildMessage(key, ctx)).toContain('LOC-7K3M9QXP');
    }
  });
  it('la confirmation donne l’acompte, la caution, le blocage et les numéros de paiement (privés, RM-26)', () => {
    const text = flat(buildMessage('confirmation', ctx));
    expect(text).toMatch(/12 500/);
    expect(text).toMatch(/40 000/);
    expect(text).toContain('Wave : +225 01 53 50 53 27');
    expect(text).toContain('Robe Émeraude (R001), taille 38');
  });
  it('sans numéro de paiement dans les réglages, rien n’est inventé', () => {
    const text = buildMessage('confirmation', { ...ctx, paymentNumbers: [] });
    expect(text).not.toContain('Numéros de paiement');
  });
  it('le rappel du retour annonce 10 % de la caution par jour', () => {
    const text = flat(buildMessage('return-reminder', ctx));
    expect(text).toContain('10 % de la caution par jour');
    expect(text).toMatch(/4 000/);
  });
  it('la restitution cite le montant rendu et chaque retenue avec son motif', () => {
    const text = flat(buildMessage('deposit-refunded', ctx));
    expect(text).toMatch(/36 000/);
    expect(text).toContain('Retenue — Pénalité de retard');
    expect(text).toContain('Retard de 1 jour');
  });
  it('le rappel de livraison signale ce qui reste à payer', () => {
    expect(flat(buildMessage('delivery-eve', ctx))).toMatch(/13 000/);
    const settled = buildMessage('delivery-eve', { ...ctx, rentalOutstanding: 0, depositOutstanding: 0 });
    expect(settled).not.toContain('Numéros de paiement');
  });
  it('le lien ouvre WhatsApp vers la cliente avec le texte prérempli', () => {
    const link = messageLink('confirmation', ctx);
    expect(link).toContain('wa.me/2250700000000');
    expect(link).toContain(encodeURIComponent('LOC-7K3M9QXP'));
    expect(messageLink('confirmation', { ...ctx, customerPhone: '' })).toBeNull();
  });
  it('seuls les messages pertinents sont proposés selon l’étape', () => {
    expect(messagesFor('REQUESTED')).toEqual(['confirmation']);
    expect(messagesFor('READY')).toEqual(['deposit-reminder', 'delivery-eve']);
    expect(messagesFor('PICKED_UP')).toEqual(['return-reminder']);
    expect(messagesFor('RETURNED')).toEqual(['deposit-refunded']);
    expect(messagesFor('EXPIRED')).toEqual([]);
  });
  it('les numéros de paiement viennent des réglages et tout le reste est ignoré', () => {
    expect(parsePaymentNumbers({ wave: '+2250153505327', orange: '0709062550', x: '123', mtn: 'pas un numéro' })).toEqual([
      { label: 'Wave', number: '+2250153505327' },
      { label: 'Orange Money', number: '0709062550' },
    ]);
    expect(parsePaymentNumbers(null)).toEqual([]);
    expect(parsePaymentNumbers(['wave'])).toEqual([]);
  });
});
