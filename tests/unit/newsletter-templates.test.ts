import { describe, expect, it } from 'vitest';
import { bodyToParagraphs, buildNewsletterCampaignEmail, buildNewsletterConfirmationEmail, listUnsubscribeHeaders } from '@/server/services/newsletter-templates';

const UNSUB = 'https://crochetfantaisie.ci/newsletter/desabonnement?t=abc';
const base = { storeName: 'Crochet Fantaisie', subject: 'Nouvelle robe émeraude', preheader: null, body: 'Bonjour,\n\nUne nouvelle robe vient d’arriver.', ctaLabel: null, ctaUrl: null, unsubscribeUrl: UNSUB };

describe('bodyToParagraphs', () => {
  it('une ligne vide sépare deux paragraphes ; un simple retour reste dans le paragraphe', () => {
    expect(bodyToParagraphs('Un\nsuite du un\n\n\nDeux\r\n\r\nTrois')).toEqual(['Un\nsuite du un', 'Deux', 'Trois']);
  });
  it('ignore les paragraphes vides', () => {
    expect(bodyToParagraphs('\n\n  \n\nA\n\n')).toEqual(['A']);
  });
});

describe('buildNewsletterConfirmationEmail', () => {
  const email = buildNewsletterConfirmationEmail({ storeName: 'Crochet Fantaisie', confirmUrl: 'https://crochetfantaisie.ci/newsletter/confirmation?t=tok' });
  it('contient le lien de confirmation dans le HTML et dans le texte', () => {
    expect(email.html).toContain('href="https://crochetfantaisie.ci/newsletter/confirmation?t=tok"');
    expect(email.text).toContain('https://crochetfantaisie.ci/newsletter/confirmation?t=tok');
    expect(email.subject).toContain('Confirmez votre inscription');
  });
  it('dit que sans ce clic rien n’est envoyé, et rassure qui n’a rien demandé', () => {
    expect(email.text).toContain('Sans ce clic, vous ne recevrez rien.');
    expect(email.text).toContain('Ignorez simplement cet e-mail');
  });
});

describe('buildNewsletterCampaignEmail', () => {
  it('contient TOUJOURS le lien de désabonnement (HTML et texte)', () => {
    const email = buildNewsletterCampaignEmail(base);
    expect(email.html).toContain(`href="${UNSUB}"`);
    expect(email.html).toContain('Se désabonner');
    expect(email.text).toContain(`Se désabonner : ${UNSUB}`);
  });

  it('ÉCHAPPE tout ce qui est saisi : jamais de HTML ni de script dans l’e-mail', () => {
    const email = buildNewsletterCampaignEmail({ ...base, subject: 'Promo <b>-20%</b>', body: 'Voir <script>alert(1)</script> & "plus"', preheader: '<img src=x onerror=alert(1)>', ctaLabel: '<i>Voir</i>', ctaUrl: 'https://exemple.com/?a=1&b="2"' });
    expect(email.html).not.toContain('<script>');
    expect(email.html).not.toContain('<img src=x');
    expect(email.html).not.toContain('<i>Voir</i>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('&amp;');
    expect(email.html).toContain('href="https://exemple.com/?a=1&amp;b=&quot;2&quot;"');
  });

  it('chaque paragraphe devient un <p>, le retour à la ligne devient <br>', () => {
    const email = buildNewsletterCampaignEmail({ ...base, body: 'Ligne 1\nLigne 2\n\nParagraphe 2' });
    expect(email.html).toContain('Ligne 1<br>Ligne 2');
    expect(email.html.match(/<p style="margin:0 0 14px/g)).toHaveLength(2);
  });

  it('le bouton n’apparaît que si le texte ET le lien sont présents', () => {
    expect(buildNewsletterCampaignEmail(base).html).not.toContain('border-radius:999px');
    expect(buildNewsletterCampaignEmail({ ...base, ctaLabel: 'Voir la collection', ctaUrl: null }).html).not.toContain('Voir la collection');
    const withButton = buildNewsletterCampaignEmail({ ...base, ctaLabel: 'Voir la collection', ctaUrl: 'https://crochetfantaisie.ci/collection' });
    expect(withButton.html).toContain('Voir la collection');
    expect(withButton.text).toContain('Voir la collection : https://crochetfantaisie.ci/collection');
  });

  it('le texte d’aperçu est caché dans le HTML', () => {
    expect(buildNewsletterCampaignEmail({ ...base, preheader: 'Une création unique' }).html).toContain('display:none');
  });

  it('un essai est marqué dans l’objet', () => {
    expect(buildNewsletterCampaignEmail({ ...base, isTest: true }).subject).toBe('[Essai] Nouvelle robe émeraude');
    expect(buildNewsletterCampaignEmail(base).subject).toBe('Nouvelle robe émeraude');
  });
});

describe('listUnsubscribeHeaders', () => {
  it('RFC 8058 : adresse entre chevrons et désabonnement en un clic', () => {
    expect(listUnsubscribeHeaders(UNSUB)).toEqual({ 'List-Unsubscribe': `<${UNSUB}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  });
});
