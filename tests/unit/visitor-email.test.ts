import { describe, expect, it } from 'vitest';
import { buildNewVisitorEmail, type NewVisitorEmailInput } from '@/server/services/visitor-email';

const input: NewVisitorEmailInput = {
  storeName: 'Crochet Fantaisie',
  sourceLabel: 'Instagram',
  landingPath: '/produit/serum',
  country: 'Côte d’Ivoire',
  region: 'Abidjan',
  city: 'Abidjan',
  device: 'mobile',
  browser: 'Chrome (Android)',
  arrivedAt: '23/11/2026 10:05',
};

describe('alerte « Nouvelle visite » (P-45)', () => {
  it('annonce la zone dans l’objet et donne provenance, page d’arrivée, appareil et heure d’Abidjan', () => {
    const email = buildNewVisitorEmail(input);
    expect(email.subject).toBe('Nouvelle visite depuis Abidjan, Côte d’Ivoire');
    for (const expected of ['Instagram', '/produit/serum', 'mobile · Chrome (Android)', '23/11/2026 10:05']) {
      expect(email.html).toContain(expected);
      expect(email.text).toContain(expected);
    }
  });

  it('ne contient ni adresse IP ni donnée de commande, et le dit', () => {
    const email = buildNewVisitorEmail(input);
    expect(email.text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
    expect(email.text).toContain('Aucune adresse IP');
    expect(email.html).toContain('Aucune adresse IP');
  });

  it('une zone inconnue n’invente rien', () => {
    const email = buildNewVisitorEmail({ ...input, country: null, region: null, city: null, device: null, browser: null });
    expect(email.subject).toBe('Nouvelle visite depuis zone inconnue');
    expect(email.text).toContain('Zone approximative : non précisée');
    expect(email.text).toContain('Appareil : non précisé');
    expect(email.html).toContain('non précisée');
  });

  it('sans page d’arrivée : la racine du site', () => {
    expect(buildNewVisitorEmail({ ...input, landingPath: null }).text).toContain('Page d’arrivée : /');
  });

  it('échappe le contenu venu du navigateur (page d’arrivée, appareil, provenance)', () => {
    const email = buildNewVisitorEmail({ ...input, landingPath: '/<script>alert(1)</script>', device: '<img src=x onerror=alert(1)>', sourceLabel: 'a & "b"' });
    expect(email.html).not.toContain('<script>');
    expect(email.html).not.toContain('<img');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('a &amp; &quot;b&quot;');
  });

  it('un objet tient sur une ligne', () => {
    const email = buildNewVisitorEmail({ ...input, region: 'Abi\ndjan', country: 'CI\r\n' });
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it('charte By Leno’o : bandeau vert et filet or, fond ivoire, document autonome sans image ni script', () => {
    const { html } = buildNewVisitorEmail(input);
    expect(html).toContain('#0C2014');
    expect(html).toContain('#C5A15B');
    expect(html).toContain('#F8F5EF');
    expect(html).toMatch(/<h1[^>]*>Nouvelle visite<\/h1>/);
    expect(html).not.toMatch(/<script|<img|<link|src="http/i);
    expect(html).not.toContain('#faf7f2');
    expect(html).not.toContain('#231f1c');
  });

  it('jamais de valeur « undefined »', () => {
    const email = buildNewVisitorEmail(input);
    for (const part of [email.subject, email.html, email.text]) expect(part).not.toContain('undefined');
  });
});
