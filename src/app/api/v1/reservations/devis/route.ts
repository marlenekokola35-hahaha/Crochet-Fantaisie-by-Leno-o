import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { RESERVATION_RATE_LIMITS } from '@/lib/constants/reservation';
import { quoteInputSchema } from '@/lib/validation/reservation.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { consumeRateLimit } from '@/server/services/rate-limit';
import { quoteReservation } from '@/server/services/reservations.service';

export const dynamic = 'force-dynamic';

/**
 * Récapitulatif calculé par le serveur (CDC §6.2 point 5, RM-02) : prix, acompte, caution, solde et échéance, à partir des tarifs en base.
 * Ne bloque aucune robe et n'enregistre rien. Refuse les dates déjà prises ou trop proches, avec le même message que la création.
 */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  if (!RESERVATION_ENABLED) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'La réservation en ligne n’est pas ouverte pour le moment.');

  const rule = RESERVATION_RATE_LIMITS.quotePerIp;
  const attempt = await consumeRateLimit(`reservation-quote:ip:${hashIdentifier(getClientIp(request))}`, rule.limit, rule.windowSeconds);
  if (!attempt.allowed) {
    throw new HttpError(429, 'RATE_LIMITED', 'Trop de calculs en peu de temps. Réessayez dans quelques minutes.', { retryable: true, retryAfterSeconds: attempt.retryAfterSeconds });
  }

  const input = quoteInputSchema.parse(await readJson(request));
  return jsonOk(await quoteReservation(input));
});
