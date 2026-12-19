import { describe, expect, it } from 'vitest';
import { FEEDBACK_LIMITS } from '@/lib/constants/feedback';
import { feedbackInputSchema } from '@/lib/validation/feedback.schema';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const base = (overrides: Record<string, unknown> = {}) => ({ siteRating: 5, idempotencyKey: KEY, ...overrides });
const issues = (value: unknown) => {
  const result = feedbackInputSchema.safeParse(value);
  return result.success ? {} : result.error.flatten().fieldErrors;
};

describe('schéma d’un retour de cliente', () => {
  it('seule la note du site est obligatoire : le reste a des valeurs par défaut sûres', () => {
    const parsed = feedbackInputSchema.parse(base());
    expect(parsed).toMatchObject({ siteRating: 5, topics: [], wantsReply: false, publishConsent: false });
    expect(parsed.serviceRating).toBeUndefined();
    expect(parsed.message).toBeUndefined();
  });

  it('la note du site est un entier de 1 à 5, sinon refusée', () => {
    for (const bad of [0, 6, 2.5, '4', null, undefined]) expect(issues(base({ siteRating: bad })).siteRating, String(bad)).toBeDefined();
    for (const good of [1, 2, 3, 4, 5]) expect(feedbackInputSchema.safeParse(base({ siteRating: good })).success).toBe(true);
  });

  it('la note du service est facultative : absente, nulle ou 0 = pas de note ; hors de 1 à 5 = refusée', () => {
    for (const none of [undefined, null, 0]) expect(feedbackInputSchema.parse(base({ serviceRating: none })).serviceRating).toBeUndefined();
    expect(feedbackInputSchema.parse(base({ serviceRating: 3 })).serviceRating).toBe(3);
    expect(issues(base({ serviceRating: 7 })).serviceRating).toBeDefined();
  });

  it('les sujets sont limités à la liste, sans doublon, dans l’ordre d’affichage', () => {
    expect(feedbackInputSchema.parse(base({ topics: ['PRICES', 'SITE_DESIGN', 'PRICES'] })).topics).toEqual(['SITE_DESIGN', 'PRICES']);
    expect(issues(base({ topics: ['PIRATE'] })).topics).toBeDefined();
  });

  it('le message est nettoyé (retours à la ligne normalisés, vide = absent) et plafonné', () => {
    expect(feedbackInputSchema.parse(base({ message: '  Très belle robe\r\nmerci  ' })).message).toBe('Très belle robe\nmerci');
    expect(feedbackInputSchema.parse(base({ message: '   ' })).message).toBeUndefined();
    expect(issues(base({ message: 'x'.repeat(FEEDBACK_LIMITS.message + 1) })).message).toBeDefined();
    expect(issues(base({ message: 'ok\u0007' })).message).toBeDefined();
  });

  it('la référence de réservation a la forme LOC-… (mise en majuscules) ; vide = absente ; une autre forme est refusée', () => {
    expect(feedbackInputSchema.parse(base({ reservationReference: ' loc-7k3m9qxp ' })).reservationReference).toBe('LOC-7K3M9QXP');
    expect(feedbackInputSchema.parse(base({ reservationReference: '' })).reservationReference).toBeUndefined();
    expect(issues(base({ reservationReference: 'CMD-7K3M9QXP' })).reservationReference).toBeDefined();
    expect(issues(base({ reservationReference: 'n’importe quoi' })).reservationReference).toBeDefined();
  });

  describe('« On me répond »', () => {
    it('exige une adresse e-mail ou un numéro valide', () => {
      expect(issues(base({ wantsReply: true })).email).toBeDefined();
      expect(feedbackInputSchema.safeParse(base({ wantsReply: true, email: 'Awa@Example.com' })).success).toBe(true);
      expect(feedbackInputSchema.parse(base({ wantsReply: true, email: 'Awa@Example.com' })).email).toBe('awa@example.com');
      expect(feedbackInputSchema.safeParse(base({ wantsReply: true, dialCode: '225', phone: '07 00 00 00 00' })).success).toBe(true);
    });

    it('un numéro invalide est refusé ; une adresse invalide aussi', () => {
      expect(issues(base({ wantsReply: true, dialCode: '225', phone: '12' })).phone).toBeDefined();
      expect(issues(base({ wantsReply: true, email: 'pas-une-adresse' })).email).toBeDefined();
    });

    it('sans « On me répond », les coordonnées ne sont pas exigées', () => {
      expect(feedbackInputSchema.safeParse(base({ wantsReply: false })).success).toBe(true);
    });
  });

  describe('accord d’affichage', () => {
    it('exige un prénom et un message', () => {
      expect(issues(base({ publishConsent: true, message: 'Merci' })).firstName).toBeDefined();
      expect(issues(base({ publishConsent: true, firstName: 'Awa' })).message).toBeDefined();
      expect(feedbackInputSchema.safeParse(base({ publishConsent: true, firstName: 'Awa', message: 'Merci beaucoup' })).success).toBe(true);
    });

    it('le prénom a une taille raisonnable et pas de caractère de contrôle', () => {
      expect(issues(base({ publishConsent: true, message: 'ok', firstName: 'A' })).firstName).toBeDefined();
      expect(issues(base({ publishConsent: true, message: 'ok', firstName: 'x'.repeat(FEEDBACK_LIMITS.firstName + 1) })).firstName).toBeDefined();
      expect(issues(base({ publishConsent: true, message: 'ok', firstName: 'Awa\u0000' })).firstName).toBeDefined();
    });
  });

  it('la clé d’envoi est obligatoire et bien formée', () => {
    expect(issues({ siteRating: 5 }).idempotencyKey).toBeDefined();
    expect(issues(base({ idempotencyKey: 'trop court' })).idempotencyKey).toBeDefined();
  });
});
