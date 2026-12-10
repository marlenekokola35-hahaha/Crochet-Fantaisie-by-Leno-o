import { z } from 'zod';

import { DELIVERY_POSITION_MESSAGES, parseDeliveryPosition } from '@/lib/rental/delivery-position';

// Position GPS de la demande de réservation (décision de Leno'o du 7 déc. 2026 : FACULTATIVE). Briques fusionnées dans
// `reservation.schema.ts` : les deux champs sont toujours optionnels ici ; `refineDeliveryPosition` décide s'il faut les exiger.

/** Champs à ajouter à l'objet du schéma de la demande. */
export const deliveryPositionShape = {
  deliveryLatitude: z.number().nullable().optional(),
  deliveryLongitude: z.number().nullable().optional(),
};

/**
 * À appeler dans le `.superRefine` du schéma de la demande.
 * `required` = true : le GPS est exigé avant l'envoi. `required` = false : la demande peut partir sans position
 * (pastille « GPS manquant » dans l'admin), mais jamais avec une position incomplète ou invalide.
 */
export function refineDeliveryPosition(
  value: { deliveryLatitude?: number | null; deliveryLongitude?: number | null },
  ctx: z.RefinementCtx,
  required: boolean,
): void {
  const result = parseDeliveryPosition(value.deliveryLatitude, value.deliveryLongitude);
  if (!result.ok) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deliveryLatitude'], message: DELIVERY_POSITION_MESSAGES[result.reason] });
    return;
  }
  if (result.position === null && required) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deliveryLatitude'], message: DELIVERY_POSITION_MESSAGES.missing });
  }
}
