import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { RESERVATION_RATE_LIMITS } from '@/lib/constants/reservation';
import { reservationInputSchema } from '@/lib/validation/reservation.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { sendReservationEmailsNow } from '@/server/services/notifications.service';
import { consumeRateLimit } from '@/server/services/rate-limit';
import { createReservation, decoyReservation } from '@/server/services/reservations.service';

export const dynamic = 'force-dynamic';

async function enforceRateLimit(key: string, rule: { limit: number; windowSeconds: number }): Promise<void> {
  const result = await consumeRateLimit(key, rule.limit, rule.windowSeconds);
  if (!result.allowed) {
    throw new HttpError(429, 'RATE_LIMITED', 'Trop de demandes envoyées. Réessayez dans quelques minutes ou écrivez-nous sur WhatsApp.', {
      retryable: true,
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
}

/** Champ piège : un humain ne le voit pas, un robot le remplit. */
function isHoneypotFilled(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  const value = (body as { companyFax?: unknown }).companyFax;
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Enregistre une demande de réservation et BLOQUE la robe (CDC §3.4, §8.3, RM-13). Garde-fous dans l'ordre : origine, interrupteur, limite par IP
 * (une demande non payée occupe la robe jusqu'à 48 h, RM-51), taille et type du corps, champ piège, validation, limite par téléphone, puis service
 * (idempotence + transaction unique + contrainte d'exclusion). 201 : créée ; 200 : même clé, demande déjà enregistrée ; 409 : dates prises.
 * E-mails (lot C) : tentative immédiate après l'enregistrement (alerte à Leno'o, accusé à la cliente) ; elle ne lève jamais et ce qui
 * échoue attend la tâche quotidienne. Une demande rejouée (même clé) n'envoie rien de nouveau.
 */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  if (!RESERVATION_ENABLED) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'La réservation en ligne n’est pas ouverte pour le moment.');

  await enforceRateLimit(`reservation:ip:${hashIdentifier(getClientIp(request))}`, RESERVATION_RATE_LIMITS.perIp);

  const body = await readJson(request);
  if (isHoneypotFilled(body)) {
    logInfo('reservation.honeypot');
    return jsonOk(decoyReservation(), 201);
  }

  const input = reservationInputSchema.parse(body);
  await enforceRateLimit(`reservation:phone:${hashIdentifier(input.phoneE164)}`, RESERVATION_RATE_LIMITS.perPhone);

  const { reservation, created } = await createReservation(input);
  if (created) await sendReservationEmailsNow(reservation.reference);
  return jsonOk(reservation, created ? 201 : 200);
});
