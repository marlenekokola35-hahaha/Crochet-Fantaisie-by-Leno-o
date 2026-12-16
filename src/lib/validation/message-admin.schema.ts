import { z } from 'zod';
import { MESSAGE_NOTE_MAX, MESSAGE_STATUSES } from '@/lib/constants/messages';

// Actions de l'admin sur un message : ouvrir (Nouveau → Lu), changer le statut, écrire la note interne.
export const messageActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('read') }),
  z.object({ action: z.literal('status'), status: z.enum(MESSAGE_STATUSES) }),
  z.object({ action: z.literal('note'), note: z.string().max(MESSAGE_NOTE_MAX, `Maximum ${MESSAGE_NOTE_MAX} caractères.`) }),
]);

export type MessageActionPayload = z.input<typeof messageActionSchema>;
