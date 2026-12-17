import { describe, expect, it } from 'vitest';
import { CONTACT_LIMITS } from '@/lib/constants/contact';
import { buildWhatsappText, cleanOrigin, fitMessage, parseWhatsappLink, prefillMessage, sourceOfLink } from '@/lib/write-sheet';

describe('parseWhatsappLink', () => {
  it('lit le numéro et le message déjà écrit d’un lien wa.me', () => {
    expect(parseWhatsappLink('https://wa.me/2250700000000?text=Bonjour%20Leno%E2%80%99o%2C%20je%20souhaite%20louer')).toEqual({ digits: '2250700000000', text: 'Bonjour Leno’o, je souhaite louer' });
    expect(parseWhatsappLink('https://wa.me/2250700000000')).toEqual({ digits: '2250700000000', text: null });
    expect(parseWhatsappLink('https://wa.me/2250700000000?text=%20%20')).toEqual({ digits: '2250700000000', text: null });
  });

  it('refuse tout autre lien : le clic garde alors son comportement normal', () => {
    for (const href of ['https://exemple.com/robes', 'http://wa.me/2250700000000', 'https://api.whatsapp.com/send?phone=2250700000000', 'https://wa.me/', 'https://wa.me/abc', 'mailto:a@b.ci', 'pas un lien', '', null, undefined]) {
      expect(parseWhatsappLink(href as string)).toBeNull();
    }
  });

  it('un faux site qui contient « wa.me » dans son nom n’est pas capté', () => {
    expect(parseWhatsappLink('https://wa.me.pirate.example/2250700000000')).toBeNull();
    expect(parseWhatsappLink('https://pirate.example/wa.me/2250700000000')).toBeNull();
  });
});

describe('fitMessage', () => {
  it('garde un texte court tel quel, avec des retours à la ligne normalisés', () => {
    expect(fitMessage('  Bonjour\r\nLeno’o  ')).toBe('Bonjour\nLeno’o');
  });

  it('coupe un texte trop long à une fin de ligne ou de mot, avec « … », sans dépasser la limite', () => {
    const lines = Array.from({ length: 80 }, (_, i) => `1 × Robe numéro ${i} — 45 000 FCFA`).join('\n');
    const fitted = fitMessage(lines);
    expect(fitted.length).toBeLessThanOrEqual(CONTACT_LIMITS.message);
    expect(fitted.endsWith('…')).toBe(true);
    expect(fitted.slice(0, -1).endsWith('FCFA')).toBe(true); // coupé sur une ligne complète
    expect(fitMessage('x'.repeat(5000)).length).toBe(CONTACT_LIMITS.message);
  });
});

describe('prefillMessage', () => {
  it('reprend le message du bouton touché (robe, dates, panier) quand il en porte un', () => {
    expect(prefillMessage({ linkText: 'Bonjour Leno’o, je souhaite louer la robe « Aria » du 14 au 16 février.', pathname: '/robe/aria', heading: 'Aria' })).toBe('Bonjour Leno’o, je souhaite louer la robe « Aria » du 14 au 16 février.');
  });

  it('sans message de bouton : une phrase de départ ; sur la fiche d’une robe, elle nomme la robe', () => {
    expect(prefillMessage({ linkText: null, pathname: '/', heading: 'By Leno’o' })).toBe('Bonjour Leno’o, j’aimerais avoir des informations.');
    expect(prefillMessage({ linkText: null, pathname: '/robe/aria', heading: '  Robe   Aria ' })).toBe('Bonjour Leno’o, j’aimerais avoir des informations sur la robe « Robe Aria ».');
    expect(prefillMessage({ linkText: null, pathname: '/robe/aria', heading: null })).toBe('Bonjour Leno’o, j’aimerais avoir des informations.');
    expect(prefillMessage({ linkText: null, pathname: '/faq', heading: 'Questions' })).toBe('Bonjour Leno’o, j’aimerais avoir des informations.');
  });

  it('un message de bouton trop court pour être envoyé est remplacé par la phrase de départ ; un trop long est coupé', () => {
    expect(prefillMessage({ linkText: 'Hello', pathname: '/', heading: null })).toBe('Bonjour Leno’o, j’aimerais avoir des informations.');
    expect(prefillMessage({ linkText: 'a '.repeat(2000), pathname: '/', heading: null }).length).toBeLessThanOrEqual(CONTACT_LIMITS.message);
  });
});

describe('buildWhatsappText', () => {
  it('ajoute « Bonjour Leno’o » s’il manque, et signe du nom', () => {
    expect(buildWhatsappText({ name: 'Awa Koné', message: 'Je cherche une robe pour un mariage.' })).toBe('Bonjour Leno’o, je cherche une robe pour un mariage.\n\n— Awa Koné');
  });

  it('garde un message qui commence déjà par une salutation', () => {
    expect(buildWhatsappText({ name: 'Awa', message: 'Bonjour Leno’o, je souhaite louer la robe « Aria ».' })).toBe('Bonjour Leno’o, je souhaite louer la robe « Aria ».\n\n— Awa');
    expect(buildWhatsappText({ name: 'Awa', message: 'Bonsoir ! Avez-vous cette robe ?' })).toMatch(/^Bonsoir ! Avez-vous cette robe \?/);
  });

  it('ne répète pas le nom s’il figure déjà dans le message', () => {
    expect(buildWhatsappText({ name: 'Awa', message: 'Bonjour, c’est Awa. Une robe en 40 ?' })).toBe('Bonjour, c’est Awa. Une robe en 40 ?');
  });
});

describe('cleanOrigin et sourceOfLink', () => {
  it('n’accepte qu’un identifiant de bouton de la forme des statistiques (minuscules, chiffres, tirets bas)', () => {
    expect(cleanOrigin('whatsapp_hero')).toBe('whatsapp_hero');
    expect(cleanOrigin(' cart_checkout ')).toBe('cart_checkout');
    for (const bad of ['', null, undefined, 'Hero', 'a-b', '<script>', 'x'.repeat(41), 'a b']) expect(cleanOrigin(bad as string)).toBeNull();
  });

  it('un lien dans le panier est une demande d’achat, tout autre un message de bouton', () => {
    expect(sourceOfLink(true)).toBe('CART');
    expect(sourceOfLink(false)).toBe('WHATSAPP_BUTTON');
  });
});
