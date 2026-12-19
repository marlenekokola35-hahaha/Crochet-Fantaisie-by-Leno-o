import { FEEDBACK_TEXT } from '@/content/feedback';
import { FEEDBACK_ALERT_DEDUPE_KEY, FEEDBACK_ENABLED, FEEDBACK_RATE_LIMITS } from '@/lib/constants/feedback';
import { feedbackInputSchema } from '@/lib/validation/feedback.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { enforceRateLimit, isHoneypotFilled } from '@/server/contact-guards';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { submitFeedback } from '@/server/services/feedback.service';
import { sendFeedbackAlertNow } from '@/server/services/notifications.service';

export const dynamic = 'force-dynamic';

/**
 * Retour d'une cliente (avis sur le site et le service). Garde-fous dans l'ordre : interrupteur, origine, limite par appareil (empreinte de
 * l'adresse, jamais l'adresse), taille du corps, champ piège (faux succès, rien d'enregistré), validation, enregistrement.
 * La réponse ne dit jamais si la référence de réservation existait.
 */
export const POST = withApi(async (request) => {
  if (!FEEDBACK_ENABLED) throw new HttpError(503, 'SERVICE_UNAVAILABLE', FEEDBACK_TEXT.unavailable);
  assertSameOrigin(request);
  await enforceRateLimit(`feedback:ip:${hashIdentifier(getClientIp(request))}`, FEEDBACK_RATE_LIMITS.perIp, FEEDBACK_TEXT.rateLimited);

  const body = await readJson(request);
  if (isHoneypotFilled(body)) {
    logInfo('feedback.honeypot');
    return jsonOk({ saved: true }, 201);
  }

  const input = feedbackInputSchema.parse(body);
  const result = await submitFeedback(input);
  // Tentative immédiate de l'alerte ; si elle échoue, la tâche quotidienne la reprendra.
  if (result.id) await sendFeedbackAlertNow(FEEDBACK_ALERT_DEDUPE_KEY(result.id));
  return jsonOk({ saved: true }, 201);
});
