import { z } from 'zod';
import { BLOCK_REASONS } from '@/lib/rental/desk/planning';
import { parseDay } from '@/lib/rental/request';
import { optionalLine } from './text-fields';

// Blocage manuel d'un exemplaire (CDC RM-11) : entretien, retouche, confection, usage personnel. Les deux jours choisis sont inclus.

const day = (message: string) => z.string({ required_error: message, invalid_type_error: message }).refine((value) => parseDay(value) !== null, message);

export const blockInputSchema = z.object({
  variantId: z.string({ required_error: 'Choisis l’exemplaire à bloquer.' }).trim().min(1, 'Choisis l’exemplaire à bloquer.').max(64),
  startDay: day('Indique le premier jour du blocage.'),
  endDay: day('Indique le dernier jour du blocage.'),
  reason: z.enum(BLOCK_REASONS, { errorMap: () => ({ message: 'Choisis le motif du blocage.' }) }),
  note: optionalLine(120),
});

export type BlockInput = z.output<typeof blockInputSchema>;
export type BlockPayload = z.input<typeof blockInputSchema>;
