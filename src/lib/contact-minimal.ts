import { HOME_CONTACT } from '@/content/home';
import { CONTACT_LIMITS } from '@/lib/constants/contact';
import { DEFAULT_DIAL_CODE } from '@/lib/shop/phone';
import { contactInputSchema } from '@/lib/validation/contact.schema';

// Formulaire de contact minimal de l'accueil : la logique PURE (sans React, sans réseau), testée à part.
// Le client tape UN seul champ « WhatsApp ou e-mail » ; on en déduit le canal de réponse, puis on construit le corps que la route
// `POST /api/v1/contact` attend déjà. Le schéma (`contactInputSchema`) reste la seule vérité : le navigateur le rejoue pour le confort,
// le serveur le rejoue pour la sécurité. Aucune règle de validation n'est dupliquée ici.

/** Le sujet envoyé : ce formulaire n'a pas de sélecteur de sujet. */
export const MINIMAL_CONTACT_TOPIC = 'OTHER' as const;

export interface MinimalContactValues {
  name: string;
  contact: string;
  message: string;
  consent: boolean;
  /** Champ piège : un humain ne le voit pas. */
  companyFax: string;
}

export type ContactTarget = { channel: 'EMAIL'; email: string } | { channel: 'WHATSAPP'; phone: string } | { channel: null };

/** Un « @ » dit une adresse e-mail ; tout le reste est lu comme un numéro (l'indicatif 225 est supposé, « + » ou « 00 » le remplace). */
export function readContactTarget(raw: string): ContactTarget {
  const value = raw.trim();
  if (value === '') return { channel: null };
  if (value.includes('@')) return { channel: 'EMAIL', email: value };
  return { channel: 'WHATSAPP', phone: value };
}

export function buildMinimalContactPayload(values: MinimalContactValues, idempotencyKey: string) {
  const target = readContactTarget(values.contact);
  return {
    topic: MINIMAL_CONTACT_TOPIC,
    name: values.name,
    replyChannel: target.channel === 'EMAIL' ? ('EMAIL' as const) : ('WHATSAPP' as const),
    dialCode: DEFAULT_DIAL_CODE,
    phone: target.channel === 'WHATSAPP' ? target.phone : '',
    email: target.channel === 'EMAIL' ? target.email : '',
    orderReference: '',
    message: values.message,
    consent: values.consent,
    idempotencyKey,
    companyFax: values.companyFax,
  };
}

export type MinimalField = 'name' | 'contact' | 'message' | 'consent';
export type MinimalErrors = Partial<Record<MinimalField, string>>;

/** Ordre du formulaire : le focus va sur le premier champ en erreur. */
export const MINIMAL_FIELD_ORDER: readonly MinimalField[] = ['name', 'contact', 'message', 'consent'];

/**
 * Ramène les erreurs du schéma (champs `phone`, `email`, `replyChannel`…) sur les quatre champs visibles. Un champ « contact » vide ou
 * qui ressemble ni à un numéro ni à une adresse reçoit un message qui parle de ce qu'on voit à l'écran, pas du canal interne.
 */
export function toMinimalErrors(fieldErrors: Record<string, string[] | undefined>, contact: string): MinimalErrors {
  const errors: MinimalErrors = {};
  const first = (field: string) => fieldErrors[field]?.[0];

  const name = first('name');
  if (name) errors.name = name;

  const target = readContactTarget(contact);
  const contactError = first('phone') ?? first('email') ?? first('replyChannel');
  if (contactError) {
    if (target.channel === null) errors.contact = HOME_CONTACT.contactEmpty;
    else if (target.channel === 'WHATSAPP' && /[a-z]/i.test(target.phone)) errors.contact = HOME_CONTACT.contactInvalid;
    else errors.contact = contactError;
  }

  const message = first('message');
  if (message) errors.message = message;
  const consent = first('consent');
  if (consent) errors.consent = consent;
  return errors;
}

/**
 * Rejoue le schéma partagé sur le corps qui sera envoyé et rend TOUTES les erreurs d'un coup, ou `null` si tout est bon.
 * Zod ne lance la règle « numéro ou e-mail valide » qu'une fois les champs simples corrects : sans la seconde passe, une personne
 * qui oublie son nom ET son numéro apprendrait l'oubli du numéro seulement au deuxième clic. La seconde passe rejoue le schéma avec
 * des valeurs correctes pour les autres champs, pour ne lire que l'erreur du contact : aucune règle de numéro n'est recopiée ici.
 */
export function validateMinimalContact(values: MinimalContactValues, idempotencyKey: string): MinimalErrors | null {
  const payload = buildMinimalContactPayload(values, idempotencyKey);
  const parsed = contactInputSchema.safeParse(payload);
  if (parsed.success) return null;

  const errors = toMinimalErrors(parsed.error.flatten().fieldErrors, values.contact);
  if (!errors.contact) {
    const probe = contactInputSchema.safeParse({ ...payload, name: 'Aa Bb', message: 'x'.repeat(CONTACT_LIMITS.messageMin), consent: true });
    if (!probe.success) {
      const contactOnly = toMinimalErrors(probe.error.flatten().fieldErrors, values.contact).contact;
      if (contactOnly) errors.contact = contactOnly;
    }
  }
  return errors;
}
