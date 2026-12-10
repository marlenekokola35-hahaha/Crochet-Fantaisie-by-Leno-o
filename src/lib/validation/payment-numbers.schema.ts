import { z } from 'zod';

// Numéros qui reçoivent les paiements (Wave, Orange Money, MTN Money, Moov Money). Jamais affichés sur le site (RM-26) : ils ne figurent que
// dans les messages WhatsApp que Leno'o envoie elle-même à une cliente. Un champ vide retire le numéro.

const number = (label: string) =>
  z
    .string()
    .trim()
    .max(20, `Le numéro ${label} est trop long.`)
    .refine((value) => value === '' || /^\+?[0-9 ]{8,20}$/.test(value), `Le numéro ${label} ne doit contenir que des chiffres (et un + au début).`)
    .optional();

export const paymentNumbersSchema = z.object({ wave: number('Wave'), orange: number('Orange Money'), mtn: number('MTN Money'), moov: number('Moov Money') });

export type PaymentNumbers = z.output<typeof paymentNumbersSchema>;
export type PaymentNumbersPayload = z.input<typeof paymentNumbersSchema>;
