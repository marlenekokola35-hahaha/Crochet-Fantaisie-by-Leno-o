import { FEEDBACK_TEXT } from '@/content/feedback';
import { readContactTarget } from '@/lib/contact-minimal';
import { RESERVATION_REFERENCE_PATTERN } from '@/lib/constants/reservation';
import type { FeedbackTopic } from '@/lib/constants/feedback';
import { DEFAULT_DIAL_CODE } from '@/lib/shop/phone';
import { feedbackInputSchema } from '@/lib/validation/feedback.schema';

// Fenêtre d'avis : la logique PURE (sans React, sans réseau), testée à part. Le schéma `feedbackInputSchema` reste la seule vérité : le navigateur
// le rejoue pour le confort, le serveur pour la sécurité. Comme sur le formulaire de l'accueil, la cliente tape UN seul champ « WhatsApp ou e-mail ».

export interface FeedbackValues {
  siteRating: number | null;
  serviceRating: number | null;
  topics: FeedbackTopic[];
  message: string;
  reservationReference: string;
  wantsReply: boolean;
  /** « WhatsApp ou e-mail » : un « @ » dit une adresse e-mail, le reste est lu comme un numéro. */
  contact: string;
  publishConsent: boolean;
  firstName: string;
  /** Champ piège : un humain ne le voit pas. */
  companyFax: string;
}

export type FeedbackField = 'siteRating' | 'serviceRating' | 'message' | 'reservationReference' | 'contact' | 'firstName';
export type FeedbackErrors = Partial<Record<FeedbackField, string>>;

/** Ordre des champs : le premier en erreur reçoit le focus. */
export const FEEDBACK_FIELD_ORDER: readonly FeedbackField[] = ['siteRating', 'serviceRating', 'message', 'reservationReference', 'contact', 'firstName'];

export const emptyFeedbackValues = (reservationReference = ''): FeedbackValues => ({
  siteRating: null,
  serviceRating: null,
  topics: [],
  message: '',
  reservationReference,
  wantsReply: false,
  contact: '',
  publishConsent: false,
  firstName: '',
  companyFax: '',
});

/** Référence reçue par l'adresse ou l'évènement : gardée seulement si elle a la bonne forme (sinon la fenêtre s'ouvre sans). */
export function cleanReference(raw: string | null | undefined): string {
  const value = (raw ?? '').trim().toUpperCase();
  return RESERVATION_REFERENCE_PATTERN.test(value) ? value : '';
}

/** Corps de la requête : les coordonnées ne partent que si la cliente a demandé une réponse, le prénom que si elle accepte l'affichage. */
export function buildFeedbackPayload(values: FeedbackValues, idempotencyKey: string) {
  const target = values.wantsReply ? readContactTarget(values.contact) : ({ channel: null } as const);
  return {
    siteRating: values.siteRating ?? undefined,
    serviceRating: values.serviceRating ?? undefined,
    topics: values.topics,
    message: values.message,
    reservationReference: values.reservationReference,
    wantsReply: values.wantsReply,
    email: target.channel === 'EMAIL' ? target.email : '',
    dialCode: DEFAULT_DIAL_CODE,
    phone: target.channel === 'WHATSAPP' ? target.phone : '',
    publishConsent: values.publishConsent,
    firstName: values.publishConsent ? values.firstName : '',
    idempotencyKey,
    companyFax: values.companyFax,
  };
}

/** Le schéma parle d'`email` et de `phone` ; l'écran n'a qu'un champ « contact ». */
const fieldOf = (path: string): FeedbackField | null => {
  if (path === 'email' || path === 'phone') return 'contact';
  return (FEEDBACK_FIELD_ORDER as readonly string[]).includes(path) ? (path as FeedbackField) : null;
};

/** Erreurs de champs renvoyées par le serveur (`fields`) ou trouvées par le schéma, ramenées aux champs de l'écran. Une seule erreur par champ. */
export function toFeedbackErrors(fieldErrors: Record<string, string[] | undefined>): FeedbackErrors {
  const found: FeedbackErrors = {};
  for (const [path, messages] of Object.entries(fieldErrors)) {
    const field = fieldOf(path);
    const message = messages?.[0];
    if (field && message && !found[field]) found[field] = message;
  }
  return found;
}

/** Rejoue le schéma dans le navigateur : null si tout est valide, sinon les erreurs par champ. */
export function validateFeedback(values: FeedbackValues, idempotencyKey: string): FeedbackErrors | null {
  const parsed = feedbackInputSchema.safeParse(buildFeedbackPayload(values, idempotencyKey));
  if (parsed.success) return null;
  const fields: Record<string, string[]> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '');
    (fields[key] ??= []).push(issue.message);
  }
  return toFeedbackErrors(fields);
}

/** Étoiles pleines puis vides, en texte (alerte e-mail, lecteurs d'écran). */
export const starsText = (value: number): string => '★'.repeat(value) + '☆'.repeat(5 - value);

export const ratingName = (value: number | null): string => (value === null ? '' : (FEEDBACK_TEXT.ratingNames[value - 1] ?? ''));
