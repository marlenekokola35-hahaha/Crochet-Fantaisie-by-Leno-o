import { z } from 'zod';

// Briques de validation de texte communes aux formulaires publics de la location (demande de réservation…).
// Même comportement que celles du schéma de commande de Meëra (dormant jusqu'à la V2) : refus des caractères de contrôle,
// espaces retirés, chaîne vide = « absent ».

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARACTERS_EXCEPT_NEWLINE = /[\u0000-\u0009\u000b-\u001f\u007f]/;
export const FORBIDDEN_CHARACTERS = 'Certains caractères ne sont pas autorisés.';
export const tooLong = (max: number) => `Maximum ${max} caractères.`;
const emptyToUndefined = (value: string | undefined) => (value ? value : undefined);

/** Texte obligatoire sur une seule ligne. */
export const requiredLine = (min: number, max: number, requiredMessage: string, tooShortMessage = requiredMessage) =>
  z
    .string({ required_error: requiredMessage, invalid_type_error: requiredMessage })
    .trim()
    .min(1, requiredMessage)
    .min(min, tooShortMessage)
    .max(max, tooLong(max))
    .refine((value) => !CONTROL_CHARACTERS.test(value), FORBIDDEN_CHARACTERS);

/** Texte facultatif sur une seule ligne : une chaîne vide devient « absent ». */
export const optionalLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max, tooLong(max))
    .refine((value) => !CONTROL_CHARACTERS.test(value), FORBIDDEN_CHARACTERS)
    .optional()
    .transform(emptyToUndefined);

/** Texte facultatif sur plusieurs lignes (note de la cliente). */
export const optionalParagraph = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .refine((value) => value.length <= max, tooLong(max))
    .refine((value) => !CONTROL_CHARACTERS_EXCEPT_NEWLINE.test(value), FORBIDDEN_CHARACTERS)
    .optional()
    .transform(emptyToUndefined);

export const optionalEmail = (max: number) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(max, tooLong(max))
    .optional()
    .transform(emptyToUndefined)
    .pipe(z.string().email('Adresse email invalide.').optional());
