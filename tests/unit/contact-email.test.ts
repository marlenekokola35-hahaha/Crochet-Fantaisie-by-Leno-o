import { describe, expect, it } from 'vitest';
import type { ContactInput } from '@/lib/validation/contact.schema';
import { buildContactEmail } from '@/server/services/contact-email';

const input = (overrides: Partial<ContactInput> = {}): ContactInput => ({
  topic: 'ORDER',
  name: 'Awa Koné',
  replyChannel: 'WHATSAPP',
  phoneE164: '+2250700000000',
  email: undefined,
  orderReference: 'CMD-7K3M9QXP',
  message: 'Bonjour,\nOù en est ma commande ?',
  idempotencyKey: '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11',
  ...overrides,
});

describe('courriel du formulaire de contact', () => {
  it('sujet, nom et référence sont dans le courriel, texte et HTML', () => {
    const mail = buildContactEmail(input(), 'Crochet Fantaisie');
    // Le libellé du sujet ORDER est « Ma réservation » depuis la reprise de Meëra (src/content/landing.ts) ; le test attendait encore « Ma commande ».
    expect(mail.subject).toBe('Nouveau message : Ma réservation — Awa Koné');
    expect(mail.text).toContain('Sujet : Ma réservation');
    expect(mail.text).toContain('Commande : CMD-7K3M9QXP');
    expect(mail.text).toContain('Où en est ma commande ?');
    expect(mail.html).toContain('CMD-7K3M9QXP');
    expect(mail.html).toContain('https://wa.me/2250700000000');
  });

  it('tout ce que le client a saisi est échappé (aucune injection HTML dans la boîte de la vendeuse)', () => {
    const mail = buildContactEmail(input({ name: '<img src=x onerror=alert(1)>', message: '<script>alert(1)</script> & plus', orderReference: undefined, topic: 'OTHER' }), 'Crochet Fantaisie');
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<img src=x');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain('&amp; plus');
  });

  it('le sujet tient sur une ligne même si le nom contient des retours à la ligne', () => {
    const mail = buildContactEmail(input({ name: 'Awa\r\nBcc: x@y.z' }), 'Crochet Fantaisie');
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });

  it('réponse par e-mail : l’adresse est proposée en réponse directe', () => {
    const mail = buildContactEmail(input({ replyChannel: 'EMAIL', phoneE164: undefined, email: 'awa@example.com' }), 'Crochet Fantaisie');
    expect(mail.html).toContain('mailto:awa@example.com');
    expect(mail.text).toContain('E-mail : awa@example.com');
  });

  it('charte By Leno’o : bandeau vert avec filet or, fond ivoire, bouton vert (jamais les couleurs de Meëra)', () => {
    const mail = buildContactEmail(input(), 'By Leno’o', { adminUrl: 'https://exemple.test/admin/messages/abc' });
    expect(mail.html).toContain('#0C2014');
    expect(mail.html).toContain('#C5A15B');
    expect(mail.html).toContain('#F8F5EF');
    expect(mail.html).not.toMatch(/#F8EEDC|#4A2210|Poppins/i);
  });

  it('bouton « Ouvrir dans l’admin » seulement si l’adresse du site est connue ; l’adresse n’est jamais injectée sans contrôle', () => {
    expect(buildContactEmail(input(), 'By Leno’o').html).not.toContain('Ouvrir dans l’admin');
    expect(buildContactEmail(input(), 'By Leno’o', { adminUrl: 'https://exemple.test/admin/messages/abc' }).html).toContain('Ouvrir dans l’admin');
    expect(buildContactEmail(input(), 'By Leno’o', { adminUrl: 'javascript:alert(1)' }).html).not.toContain('javascript:');
  });

  it('selon l’origine, l’objet et l’introduction changent ; le formulaire garde l’objet historique', () => {
    expect(buildContactEmail(input(), 'By Leno’o', { source: 'WHATSAPP_BUTTON' }).subject).toMatch(/^Nouveau message WhatsApp : /);
    expect(buildContactEmail(input(), 'By Leno’o', { source: 'CART' }).subject).toMatch(/^Nouveau message \(panier\) : /);
    expect(buildContactEmail(input(), 'By Leno’o', { source: 'CONTACT_FORM' }).subject).toMatch(/^Nouveau message : /);
  });

  it('la page d’origine et la date de réception figurent dans le courriel (texte échappé)', () => {
    const mail = buildContactEmail(input(), 'By Leno’o', { pagePath: '/contact<x>', receivedAt: new Date('2026-12-15T10:00:00Z') });
    expect(mail.html).toContain('/contact&lt;x&gt;');
    expect(mail.text).toContain('Reçu via : Formulaire de contact (/contact<x>)');
  });
});

