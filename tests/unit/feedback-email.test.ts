import { describe, expect, it } from 'vitest';
import { buildFeedbackAlertEmail, type FeedbackAlertEmailInput } from '@/server/services/feedback-email';

const input = (overrides: Partial<FeedbackAlertEmailInput> = {}): FeedbackAlertEmailInput => ({
  storeName: 'By Leno’o',
  siteRating: 5,
  serviceRating: 4,
  topicLabels: ['Prix', 'Livraison et retour'],
  message: 'Très belle robe <b>merci</b>',
  verified: true,
  wantsReply: false,
  low: false,
  receivedAt: '16/12/2026 à 10:00',
  adminUrl: 'https://leno.example/admin/retours',
  ...overrides,
});

describe('e-mail d’alerte « nouvel avis »', () => {
  it('un bon avis : objet simple, notes en étoiles, sujets, message, bouton vers les retours', () => {
    const mail = buildFeedbackAlertEmail(input());
    expect(mail.subject).toBe('Nouvel avis de cliente — By Leno’o');
    expect(mail.html).toContain('★★★★★');
    expect(mail.html).toContain('Prix, Livraison et retour');
    expect(mail.html).toContain('vérifiée');
    expect(mail.html).toContain('https://leno.example/admin/retours');
    expect(mail.text).toContain('Site : ★★★★★ (5/5)');
    expect(mail.text).toContain('Service : ★★★★☆ (4/5)');
  });

  it('une note basse : objet « ⚠️ », à lire rapidement', () => {
    const mail = buildFeedbackAlertEmail(input({ low: true, siteRating: 1 }));
    expect(mail.subject).toBe('⚠️ Un avis à lire rapidement — By Leno’o');
  });

  it('le message de la cliente est ÉCHAPPÉ dans le HTML', () => {
    const mail = buildFeedbackAlertEmail(input());
    expect(mail.html).toContain('&lt;b&gt;merci&lt;/b&gt;');
    expect(mail.html).not.toContain('<b>merci</b>');
  });

  it('JAMAIS de coordonnées dans l’e-mail : « réponse souhaitée » renvoie vers l’administration', () => {
    const mail = buildFeedbackAlertEmail(input({ wantsReply: true }));
    expect(mail.html).toContain('coordonnées dans l’administration');
    expect(mail.html).not.toMatch(/@example\.com|wa\.me|mailto:/);
  });

  it('sans message : le dit ; sans note du service : pas de ligne « Service » ; cliente non vérifiée : le dit', () => {
    const mail = buildFeedbackAlertEmail(input({ message: null, serviceRating: null, topicLabels: [], verified: false }));
    expect(mail.html).toContain('Pas de message écrit.');
    expect(mail.html).not.toContain('Service');
    expect(mail.html).toContain('non vérifiée');
  });

  it('sans adresse du site : pas de bouton (jamais un lien cassé)', () => {
    expect(buildFeedbackAlertEmail(input({ adminUrl: null })).html).not.toContain('Ouvrir les retours');
  });

  it('charte By Leno’o : bandeau vert et filet or, fond ivoire', () => {
    const html = buildFeedbackAlertEmail(input()).html;
    expect(html).toContain('#0C2014');
    expect(html).toContain('#C5A15B');
    expect(html).toContain('#F8F5EF');
  });
});
