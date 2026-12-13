// Newsletter (lot F) : textes de consentement, limites, adresses. Une seule source, lue par le navigateur et par le serveur.

/**
 * Phrase EXACTE affichée à côté de la case à cocher. Elle est aussi celle qui est enregistrée avec l'inscription (preuve du consentement) :
 * changer ce texte ne modifie pas les inscriptions déjà faites, qui gardent la phrase qu'elles ont réellement vue.
 */
export const NEWSLETTER_CONSENT_TEXT = 'J’accepte de recevoir la newsletter (nouvelles créations et promotions) par e-mail. Je peux me désabonner à tout moment.';

export const NEWSLETTER_SOURCES = ['footer', 'final-cta', 'promo'] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];

export const NEWSLETTER_LIMITS = { email: 254, subject: 150, preheader: 150, body: 5000, ctaLabel: 40, ctaUrl: 500 } as const;

/** Envois par appel de l'envoi par lots : de quoi tenir dans la durée d'une fonction, quelle que soit la lenteur du fournisseur. */
export const NEWSLETTER_BATCH_SIZE = 25;
/** Temps accordé à la newsletter dans la tâche quotidienne (partagé avec la collecte et l'envoi des e-mails de location). */
export const NEWSLETTER_TIME_BUDGET_MS = 15_000;
/** Essais d'envoi d'un même e-mail avant abandon. */
export const NEWSLETTER_MAX_ATTEMPTS = 3;
/** Un message de confirmation par adresse et par ce délai : empêche d'utiliser le formulaire pour inonder une boîte. */
export const NEWSLETTER_CONFIRMATION_COOLDOWN_MS = 10 * 60 * 1000;
/** Les confirmations jamais parties (pas de clé d'envoi, panne) sont retentées par la tâche quotidienne pendant ce délai. */
export const NEWSLETTER_CONFIRMATION_RETRY_HOURS = 48;

export const NEWSLETTER_RATE_LIMITS = {
  perIp: { limit: 5, windowSeconds: 3600 },
  perAddress: { limit: 3, windowSeconds: 86_400 },
  unsubscribePerIp: { limit: 30, windowSeconds: 3600 },
} as const;

export const NEWSLETTER_API_PATH = '/api/v1/newsletter';
export const NEWSLETTER_UNSUBSCRIBE_API_PATH = '/api/v1/newsletter/unsubscribe';
export const NEWSLETTER_CONFIRMATION_PAGE = '/newsletter/confirmation';
export const NEWSLETTER_UNSUBSCRIBE_PAGE = '/newsletter/desabonnement';

export const ADMIN_NEWSLETTER_PATH = '/admin/newsletter';
export const ADMIN_NEWSLETTER_API_PATH = '/api/v1/admin/newsletter';
export const ADMIN_NEWSLETTER_CAMPAIGNS_API_PATH = '/api/v1/admin/newsletter/campaigns';

export const NEWSLETTER_STATUS_LABELS = { PENDING: 'En attente de confirmation', CONFIRMED: 'Confirmée', UNSUBSCRIBED: 'Désabonnée' } as const;
export const NEWSLETTER_CAMPAIGN_STATUS_LABELS = { DRAFT: 'Brouillon', SENDING: 'Envoi en cours', SENT: 'Envoyée' } as const;

/** Forme d'un jeton (32 octets en base64url = 43 caractères) : tout autre texte est refusé avant d'aller en base. */
export const NEWSLETTER_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
