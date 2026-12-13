import { describe, expect, it } from 'vitest';
import { NEWSLETTER_CONSENT_TEXT } from '@/lib/constants/newsletter';
import { isSafeCampaignUrl, newsletterCampaignSchema, newsletterSubscribeSchema, newsletterTokenSchema, normalizeEmail } from '@/lib/validation/newsletter.schema';

describe('newsletterSubscribeSchema', () => {
  it('normalise l’adresse (espaces, majuscules) et accepte un consentement explicite', () => {
    expect(newsletterSubscribeSchema.parse({ email: '  Awa.Kone@Exemple.COM ', consent: true })).toEqual({ email: 'awa.kone@exemple.com', consent: true, source: 'footer' });
  });

  it('REFUSE sans consentement : absent, faux, ou autre chose que « true »', () => {
    for (const consent of [undefined, false, 'true', 1, 'on', null]) {
      const result = newsletterSubscribeSchema.safeParse({ email: 'a@b.ci', consent });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.flatten().fieldErrors.consent?.[0]).toBe('Cochez la case pour vous inscrire.');
    }
  });

  it('refuse les adresses invalides, vides ou démesurées', () => {
    for (const email of ['', 'pas-une-adresse', 'a@b', '@b.ci', 'a b@c.ci', 'a@b.ci, c@d.ci', '<x>@b.ci', `${'a'.repeat(250)}@b.ci`]) {
      expect(newsletterSubscribeSchema.safeParse({ email, consent: true }).success).toBe(false);
    }
  });

  it('refuse un champ inconnu (le serveur ne lit que ce qu’il attend) et une origine inconnue', () => {
    expect(newsletterSubscribeSchema.safeParse({ email: 'a@b.ci', consent: true, status: 'CONFIRMED' }).success).toBe(false);
    expect(newsletterSubscribeSchema.safeParse({ email: 'a@b.ci', consent: true, source: 'ailleurs' }).success).toBe(false);
  });

  it('la phrase de consentement enregistrée est celle de la case, sans promesse inexacte', () => {
    expect(NEWSLETTER_CONSENT_TEXT).toContain('désabonner à tout moment');
  });
});

describe('normalizeEmail et jeton', () => {
  it('normalizeEmail', () => {
    expect(normalizeEmail('  A@B.ci ')).toBe('a@b.ci');
  });
  it('un jeton a exactement la forme de 32 octets en base64url', () => {
    expect(newsletterTokenSchema.safeParse('A'.repeat(43)).success).toBe(true);
    for (const token of ['', 'court', 'A'.repeat(42), 'A'.repeat(44), `${'A'.repeat(42)}!`, `${'A'.repeat(42)}'`]) expect(newsletterTokenSchema.safeParse(token).success).toBe(false);
  });
});

describe('newsletterCampaignSchema', () => {
  const valid = { subject: 'Nouvelle robe', body: 'Une nouvelle robe est arrivée.' };
  it('accepte un message simple, les champs facultatifs vides devenant null', () => {
    expect(newsletterCampaignSchema.parse({ ...valid, preheader: '', ctaLabel: '', ctaUrl: '' })).toEqual({ ...valid, preheader: null, ctaLabel: null, ctaUrl: null });
  });
  it('le bouton demande le texte ET le lien', () => {
    expect(newsletterCampaignSchema.safeParse({ ...valid, ctaLabel: 'Voir' }).success).toBe(false);
    expect(newsletterCampaignSchema.safeParse({ ...valid, ctaUrl: 'https://crochetfantaisie.ci' }).success).toBe(false);
    expect(newsletterCampaignSchema.safeParse({ ...valid, ctaLabel: 'Voir', ctaUrl: 'https://crochetfantaisie.ci' }).success).toBe(true);
  });
  it('le lien du bouton : https vers un site public, sinon refus', () => {
    for (const ctaUrl of ['javascript:alert(1)', 'http://exemple.com', 'https://127.0.0.1/a', 'https://nom:mdp@exemple.com', 'exemple.com']) {
      expect(newsletterCampaignSchema.safeParse({ ...valid, ctaLabel: 'Voir', ctaUrl }).success).toBe(false);
    }
    expect(isSafeCampaignUrl('https://www.instagram.com/crochetfantaisie')).toBe(true);
  });
  it('objet et message : minimum et maximum', () => {
    expect(newsletterCampaignSchema.safeParse({ ...valid, subject: 'ab' }).success).toBe(false);
    expect(newsletterCampaignSchema.safeParse({ ...valid, subject: 'x'.repeat(151) }).success).toBe(false);
    expect(newsletterCampaignSchema.safeParse({ ...valid, body: 'court' }).success).toBe(false);
    expect(newsletterCampaignSchema.safeParse({ ...valid, body: 'x'.repeat(5001) }).success).toBe(false);
  });
  it('refuse un champ inconnu (impossible de forcer un statut depuis le navigateur)', () => {
    expect(newsletterCampaignSchema.safeParse({ ...valid, status: 'SENT' }).success).toBe(false);
  });
});
