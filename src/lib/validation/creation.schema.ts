import { z } from 'zod';
import { CREATION_PAYMENT_KINDS } from '@/lib/rental/desk/creation';
import { PAYMENT_METHODS } from '@/lib/rental/desk/labels';
import { MAX_PAYMENT_AMOUNT } from '@/lib/rental/desk/ledger';
import { parseDay } from '@/lib/rental/request';
import { DEFAULT_DIAL_CODE, normalizePhone } from '@/lib/shop/phone';
import { optionalEmail, optionalLine, optionalParagraph, requiredLine } from './text-fields';

// Commande de création saisie par Leno'o (CDC RM-52, RM-53) : un parcours distinct de la location, sans calendrier ni caution.
// Pas de formulaire public en V1 : la cliente écrit sur WhatsApp, Leno'o enregistre la commande ici.

const money = (label: string, min: number) =>
  z
    .number({ required_error: `Indique ${label}.`, invalid_type_error: `Indique ${label} en chiffres.` })
    .int(`${label[0]?.toUpperCase() ?? ''}${label.slice(1)} doit être un nombre entier de FCFA.`)
    .min(min, min > 0 ? `${label[0]?.toUpperCase() ?? ''}${label.slice(1)} doit être supérieur à 0.` : 'Montant négatif impossible.')
    .max(MAX_PAYMENT_AMOUNT, 'Montant trop élevé : vérifie les zéros.');

const methodField = z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: 'Choisis le mode de paiement.' }) });
const reason = requiredLine(3, 200, 'Indique le motif.', 'Le motif doit compter au moins 3 caractères.');

export const creationInputSchema = z
  .object({
    fullName: requiredLine(2, 120, 'Indique le nom et prénom de la cliente.', 'Le nom doit compter au moins 2 caractères.'),
    phoneDialCode: z.string().trim().max(8).default(DEFAULT_DIAL_CODE),
    phone: z.string({ required_error: 'Indique le numéro de téléphone.' }).trim().min(1, 'Indique le numéro de téléphone.').max(30, 'Ce numéro de téléphone est trop long.'),
    email: optionalEmail(120),
    title: requiredLine(3, 120, 'Décris la création commandée.', 'La description doit compter au moins 3 caractères.'),
    modelName: optionalLine(120),
    details: optionalParagraph(1000),
    totalAmount: money('le prix convenu', 1),
    shipping: z.boolean().default(false),
    deliveryAddress: optionalLine(300),
    /** Date de livraison promise, « AAAA-MM-JJ » ; le délai de confection reste à confirmer (CDC §14.1-20). */
    promisedOn: z.string().refine((value) => parseDay(value) !== null, 'Date invalide.').optional(),
  })
  .transform((value, context) => {
    const phone = normalizePhone(value.phoneDialCode, value.phone);
    if (!phone.ok) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: phone.message });
      return z.NEVER;
    }
    return { ...value, phoneE164: phone.e164 };
  });

export type CreationInput = z.output<typeof creationInputSchema>;
export type CreationPayload = z.input<typeof creationInputSchema>;

export const CREATION_TRANSITION_TARGETS = ['IN_PRODUCTION', 'VIDEO_SENT', 'DELIVERED', 'CLOSED'] as const;

export const creationActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('transition'), to: z.enum(CREATION_TRANSITION_TARGETS), note: optionalLine(200) }),
  z.object({
    action: z.literal('payment'),
    kind: z.enum(CREATION_PAYMENT_KINDS, { errorMap: () => ({ message: 'Choisis le type de paiement.' }) }),
    method: methodField,
    amount: money('le montant', 1),
    receivedOn: z.string().refine((value) => parseDay(value) !== null, 'Date invalide.').optional(),
    providerRef: optionalLine(60),
    note: optionalLine(200),
  }),
  z.object({ action: z.literal('void-payment'), paymentId: z.string().trim().min(1).max(64), reason }),
  z.object({ action: z.literal('cancel'), reason }),
  z.object({ action: z.literal('note'), note: optionalParagraph(1000) }),
]);

export type CreationAction = z.output<typeof creationActionSchema>;
export type CreationActionPayload = z.input<typeof creationActionSchema>;
