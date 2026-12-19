import { describe, expect, it } from 'vitest';
import { buildFeedbackPayload, cleanReference, emptyFeedbackValues, toFeedbackErrors, validateFeedback, type FeedbackValues } from '@/lib/shop/feedback';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const values = (overrides: Partial<FeedbackValues> = {}): FeedbackValues => ({ ...emptyFeedbackValues(), siteRating: 5, ...overrides });

describe('cleanReference', () => {
  it('garde une référence de réservation bien formée, en majuscules ; sinon la fenêtre s’ouvre sans référence', () => {
    expect(cleanReference(' loc-7k3m9qxp ')).toBe('LOC-7K3M9QXP');
    for (const bad of ['1', '', null, undefined, 'CMD-7K3M9QXP', 'LOC-', '<script>']) expect(cleanReference(bad as string)).toBe('');
  });
});

describe('buildFeedbackPayload', () => {
  it('les coordonnées ne partent que si la cliente demande une réponse ; le prénom que si elle accepte l’affichage', () => {
    const quiet = buildFeedbackPayload(values({ contact: 'awa@example.com', firstName: 'Awa' }), KEY);
    expect(quiet).toMatchObject({ wantsReply: false, email: '', phone: '', publishConsent: false, firstName: '' });
    const withReply = buildFeedbackPayload(values({ wantsReply: true, contact: 'Awa@Example.com', publishConsent: true, firstName: 'Awa', message: 'Merci' }), KEY);
    expect(withReply).toMatchObject({ wantsReply: true, email: 'Awa@Example.com', phone: '', publishConsent: true, firstName: 'Awa' }); // la mise en minuscules est faite par le schéma
  });

  it('un « @ » fait une adresse e-mail, le reste un numéro (indicatif de la Côte d’Ivoire)', () => {
    const phone = buildFeedbackPayload(values({ wantsReply: true, contact: '07 00 00 00 00' }), KEY);
    expect(phone).toMatchObject({ email: '', dialCode: '225' });
    expect(phone.phone).not.toBe('');
  });

  it('une note retirée ou jamais choisie n’est pas envoyée', () => {
    const payload = buildFeedbackPayload(values({ siteRating: null, serviceRating: null }), KEY);
    expect(payload.siteRating).toBeUndefined();
    expect(payload.serviceRating).toBeUndefined();
  });
});

describe('validateFeedback', () => {
  it('un avis minimal (note du site seule) est valide', () => {
    expect(validateFeedback(values(), KEY)).toBeNull();
  });

  it('sans note du site : erreur sur ce champ', () => {
    expect(validateFeedback(values({ siteRating: null }), KEY)).toHaveProperty('siteRating');
  });

  it('« On me répond » sans coordonnées : l’erreur est sur le champ unique « contact » (pas sur « email »)', () => {
    const errors = validateFeedback(values({ wantsReply: true, contact: '' }), KEY);
    expect(errors).toHaveProperty('contact');
    expect(errors).not.toHaveProperty('email');
  });

  it('un numéro invalide est signalé sur « contact » aussi', () => {
    expect(validateFeedback(values({ wantsReply: true, contact: '12' }), KEY)).toHaveProperty('contact');
  });

  it('accord d’affichage sans prénom ni message : les deux champs sont signalés', () => {
    const errors = validateFeedback(values({ publishConsent: true }), KEY);
    expect(errors).toHaveProperty('firstName');
    expect(errors).toHaveProperty('message');
  });

  it('une référence mal formée est signalée', () => {
    expect(validateFeedback(values({ reservationReference: 'CMD-1234' }), KEY)).toHaveProperty('reservationReference');
  });
});

describe('toFeedbackErrors', () => {
  it('ramène les champs du schéma aux champs de l’écran, une seule erreur par champ, en ignorant les inconnus', () => {
    expect(toFeedbackErrors({ email: ['Adresse invalide.'], phone: ['Numéro invalide.'], message: ['Trop long.', 'Autre'], inconnu: ['x'], siteRating: [] })).toEqual({ contact: 'Adresse invalide.', message: 'Trop long.' });
  });
});
