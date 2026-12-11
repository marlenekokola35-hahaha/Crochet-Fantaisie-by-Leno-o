import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, withApi } from '@/server/http';
import { resendReservationEmail } from '@/server/services/reservation-email-admin.service';

export const dynamic = 'force-dynamic';

/** Relance un e-mail abandonné de la réservation (bouton « Renvoyer » de la fiche, lot C). */
export const POST = withApi(async (request, context: { params: { id: string; emailId: string } }) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  return jsonOk(await resendReservationEmail({ reservationId: context.params.id, emailId: context.params.emailId, admin }));
});
