import { z } from 'zod';
import { DEFAULT_DIAL_CODE, normalizePhone } from '@/lib/shop/phone';

// Liste d'attente du teaser : le MÊME schéma valide le navigateur (confort) et le serveur (vérité).
// Données minimales (CDC §9.2) : prénom, numéro WhatsApp, consentement. Rien d'autre n'est demandé.

export const WAITLIST_LIMITS = { firstName: 60 } as const;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

export const waitlistInputSchema = z
  .object({
    firstName: z
      .string({ required_error: 'Indiquez votre prénom.', invalid_type_error: 'Indiquez votre prénom.' })
      .trim()
      .min(1, 'Indiquez votre prénom.')
      .min(2, 'Votre prénom est trop court.')
      .max(WAITLIST_LIMITS.firstName, `Maximum ${WAITLIST_LIMITS.firstName} caractères.`)
      .refine((value) => !CONTROL_CHARACTERS.test(value), 'Certains caractères ne sont pas autorisés.'),
    // Absent : on suppose 225. Vide (la cliente l'a effacé) : on le lui demande, sans deviner un pays à sa place.
    dialCode: z.string().trim().max(5).optional(),
    phone: z
      .string({ required_error: 'Indiquez votre numéro WhatsApp.', invalid_type_error: 'Indiquez votre numéro WhatsApp.' })
      .trim()
      .min(1, 'Indiquez votre numéro WhatsApp.')
      .max(30, 'Numéro trop long.'),
    consent: z.literal(true, { errorMap: () => ({ message: 'Cochez la case pour vous inscrire.' }) }),
    /** Champ piège : un humain ne le voit pas, un robot le remplit. */
    companyFax: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const result = normalizePhone(value.dialCode ?? DEFAULT_DIAL_CODE, value.phone);
    if (!result.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: result.message });
  })
  .transform((value) => {
    const result = normalizePhone(value.dialCode ?? DEFAULT_DIAL_CODE, value.phone);
    return { firstName: value.firstName, phoneE164: result.ok ? result.e164 : '' };
  });

export type WaitlistInput = z.output<typeof waitlistInputSchema>;
