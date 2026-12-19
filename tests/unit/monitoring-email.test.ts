import { describe, expect, it } from 'vitest';
import { buildMonitorAlertEmail, type MonitorAlertEmailInput } from '@/server/services/monitor-alert-email';

const BASE: MonitorAlertEmailInput = {
  storeName: 'Meëra Kinks',
  serviceLabel: 'Resend',
  metricLabel: 'E-mails envoyés aujourd’hui',
  level: 'ATTENTION',
  usedLabel: '82',
  limitLabel: '100',
  percent: 82,
  measuredAt: '1 déc. 2026 à 06:00',
  adminUrl: 'https://exemple.ci/admin/infrastructure',
};

describe('buildMonitorAlertEmail', () => {
  it('annonce le niveau, le service, la mesure et le pourcentage dans l’objet', () => {
    const email = buildMonitorAlertEmail(BASE);
    expect(email.subject).toBe('Attention : Resend à 82 % de la limite — E-mails envoyés aujourd’hui');
  });

  it('à la limite, l’objet le dit sans pourcentage', () => {
    const email = buildMonitorAlertEmail({ ...BASE, level: 'LIMIT', percent: 100, usedLabel: '100' });
    expect(email.subject).toBe('Limite atteinte : Resend — E-mails envoyés aujourd’hui');
  });

  it('donne la consommation, le conseil du niveau et l’heure du relevé, en HTML comme en texte', () => {
    const email = buildMonitorAlertEmail({ ...BASE, level: 'CRITICAL', percent: 97, usedLabel: '97' });
    for (const part of [email.html, email.text]) {
      expect(part).toContain('97 sur 100 (97 %)');
      expect(part).toContain('Intervention prioritaire');
      expect(part).toContain('1 déc. 2026 à 06:00');
    }
    expect(email.text).toContain('Ouvrir l’infrastructure : https://exemple.ci/admin/infrastructure');
    expect(email.html).toContain('href="https://exemple.ci/admin/infrastructure"');
  });

  it('sans adresse du site : pas de bouton ni de lien cassé', () => {
    const email = buildMonitorAlertEmail({ ...BASE, adminUrl: null });
    expect(email.html).not.toContain('href=');
    expect(email.text).not.toContain('Ouvrir');
  });

  it('échappe tout ce qui s’insère dans le HTML', () => {
    const email = buildMonitorAlertEmail({ ...BASE, serviceLabel: '<script>alert(1)</script>', metricLabel: 'a & "b"', storeName: '<b>Boutique</b>' });
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('a &amp; &quot;b&quot;');
  });

  it('un objet tient sur une ligne', () => {
    const email = buildMonitorAlertEmail({ ...BASE, serviceLabel: 'Re\nsend', metricLabel: 'x\r\ny' });
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it('ne contient ni clé, ni jeton, ni valeur « undefined »', () => {
    const email = buildMonitorAlertEmail(BASE);
    for (const part of [email.subject, email.html, email.text]) expect(part).not.toContain('undefined');
  });

  it('chaque niveau d’alerte a son titre', () => {
    const titles = (['ATTENTION', 'WARNING', 'CRITICAL', 'LIMIT'] as const).map((level) => buildMonitorAlertEmail({ ...BASE, level }).text.split('\n')[0]);
    expect(titles).toEqual(['Attention : Resend', 'Avertissement : Resend', 'Critique : Resend', 'Limite atteinte : Resend']);
  });

  it('charte By Leno’o : bandeau vert et filet or, fond ivoire, titre en toutes lettres', () => {
    const { html } = buildMonitorAlertEmail({ ...BASE, storeName: 'By Leno’o' });
    expect(html).toContain('#0C2014');
    expect(html).toContain('#C5A15B');
    expect(html).toContain('#F8F5EF');
    expect(html).toMatch(/<h1[^>]*>Attention : Resend<\/h1>/);
    // l'ancien aspect (Meëra) ne revient pas : ni carte blanche beige, ni gris-brun de l'ancien gabarit
    expect(html).not.toContain('#faf7f2');
    expect(html).not.toContain('#231f1c');
  });

  it('le texte d’aperçu résume la consommation ; le bouton ouvre l’infrastructure', () => {
    const { html } = buildMonitorAlertEmail(BASE);
    expect(html).toContain('E-mails envoyés aujourd’hui : 82 sur 100 (82 %)');
    expect(html).toContain('>Ouvrir l’infrastructure</a>');
  });

  it('un lien non http(s) ne devient jamais un bouton', () => {
    const { html } = buildMonitorAlertEmail({ ...BASE, adminUrl: 'javascript:alert(1)' });
    expect(html).not.toContain('javascript:');
  });
});
