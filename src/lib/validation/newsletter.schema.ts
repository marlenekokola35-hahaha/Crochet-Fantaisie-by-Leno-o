import { z } from 'zod';
import { NEWSLETTER_LIMITS, NEWSLETTER_SOURCES, NEWSLETTER_TOKEN_PATTERN } from '@/lib/constants/newsletter';
import { isPrivateOrIpHost } from '@/lib/video-link';

// Inscription et campagnes de la newsletter (lot F). Le serveur refait toute la validation : rien de ce que le navigateur envoie n'est cru.

/** Adresse plausible : une partie locale sans espace ni « @ », un domaine avec au moins un point. La vraie vérification est le lien de confirmation. */
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

const emailField = z
  .string({ required_error: 'Indiquez votre adresse e-mail.' })
  .transform(normalizeEmail)
  .refine((value) => value.length > 0, 'Indiquez votre adresse e-mail.')
  .refine((value) => value.length <= NEWSLETTER_LIMITS.email, 'Cette adresse est trop longue.')
  .refine((value) => EMAIL_PATTERN.test(value), 'Cette adresse e-mail n’a pas l’air valide.');

export const newsletterSubscribeSchema = z
  .object({
    email: emailField,
    // La case n'est jamais cochée d'avance : seul un « true » explicite compte comme consentement.
    consent: z.literal(true, { errorMap: () => ({ message: 'Cochez la case pour vous inscrire.' }) }),
    source: z.enum(NEWSLETTER_SOURCES).default('footer'),
  })
  .strict();

export type NewsletterSubscribeInput = z.output<typeof newsletterSubscribeSchema>;

export const newsletterTokenSchema = z.string().regex(NEWSLETTER_TOKEN_PATTERN);

export const newsletterUnsubscribeSchema = z.object({ token: newsletterTokenSchema }).strict();

/** Lien du bouton d'une campagne : https, sans identifiant, vers un site public. */
export function isSafeCampaignUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && url.username === '' && url.password === '' && url.port === '' && !isPrivateOrIpHost(url.hostname);
}

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => (value && value !== '' ? value : null));

export const newsletterCampaignSchema = z
  .object({
    subject: z.string({ required_error: 'Donnez un objet à l’e-mail.' }).trim().min(3, 'L’objet est trop court.').max(NEWSLETTER_LIMITS.subject, `L’objet est trop long (${NEWSLETTER_LIMITS.subject} caractères maximum).`),
    preheader: optionalText(NEWSLETTER_LIMITS.preheader, `Le texte d’aperçu est trop long (${NEWSLETTER_LIMITS.preheader} caractères maximum).`),
    body: z.string({ required_error: 'Écrivez le message.' }).trim().min(10, 'Le message est trop court.').max(NEWSLETTER_LIMITS.body, `Le message est trop long (${NEWSLETTER_LIMITS.body} caractères maximum).`),
    ctaLabel: optionalText(NEWSLETTER_LIMITS.ctaLabel, `Le texte du bouton est trop long (${NEWSLETTER_LIMITS.ctaLabel} caractères maximum).`),
    ctaUrl: optionalText(NEWSLETTER_LIMITS.ctaUrl, 'Le lien du bouton est trop long.'),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.ctaLabel && !value.ctaUrl) context.addIssue({ code: 'custom', path: ['ctaUrl'], message: 'Indiquez le lien du bouton, ou retirez son texte.' });
    if (value.ctaUrl && !value.ctaLabel) context.addIssue({ code: 'custom', path: ['ctaLabel'], message: 'Indiquez le texte du bouton, ou retirez son lien.' });
    if (value.ctaUrl && !isSafeCampaignUrl(value.ctaUrl)) context.addIssue({ code: 'custom', path: ['ctaUrl'], message: 'Le lien du bouton doit commencer par https:// et mener à un site public.' });
  });

export type NewsletterCampaignInput = z.output<typeof newsletterCampaignSchema>;
export type NewsletterCampaignFormInput = z.input<typeof newsletterCampaignSchema>;
