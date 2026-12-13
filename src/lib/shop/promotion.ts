import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date requise.');

export const promotionSchema = z
  .object({
    active: z.boolean(),
    title: z.string().trim().min(3, 'Titre trop court.').max(80),
    message: z.string().trim().min(3, 'Message trop court.').max(200),
    percent: z.coerce.number().int().min(1).max(70),
    startsAt: day,
    endsAt: day,
  })
  .refine((p) => p.endsAt >= p.startsAt, { path: ['endsAt'], message: 'La fin doit suivre le début.' });

export type Promotion = z.infer<typeof promotionSchema>;

/** La promotion à appliquer aujourd’hui (Bouaké est à UTC+0), ou null. */
export function activePromotion(raw: unknown, now: Date = new Date()): Promotion | null {
  const parsed = promotionSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.active) return null;
  const today = now.toISOString().slice(0, 10);
  return today >= parsed.data.startsAt && today <= parsed.data.endsAt ? parsed.data : null;
}

/** Prix remisé, arrondi à 5 FCFA. Jamais appliqué à la caution ni à la livraison. */
export const discounted = (price: number, percent: number): number => Math.round((price * (100 - percent)) / 500) * 5;
