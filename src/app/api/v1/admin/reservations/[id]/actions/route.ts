import { reservationActionSchema } from '@/lib/validation/reservation-admin.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { sendReservationEmailsNow } from '@/server/services/notifications.service';
import { applyReservationAction } from '@/server/services/reservations-admin.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/**
 * Porte unique d'écriture du back-office sur une réservation (CDC §7.1, §19.4) : le champ `action` choisit l'opération (changement d'étape,
 * paiement, annulation de ligne, remise et livraison, contrôles, annulation, contrôle photo, décompte du retour…). Le serveur revérifie
 * chaque règle et recalcule les statuts : le navigateur n'en décide aucun. 40 Ko couvrent largement 6 photos (adresses de 200 caractères).
 * E-mails (lot C) : ceux que l'action a mis en file (confirmation, remerciement) partent juste après ; l'envoi ne lève jamais.
 */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const action = reservationActionSchema.parse(await readJson(request, 40_000));
  const result = await applyReservationAction(params.id, action, admin);
  await sendReservationEmailsNow(result.reference);
  return jsonOk(result);
});
