import { z } from 'zod';
import { SASPAY_HEADERS, SASPAY_WEBHOOK_MAX_BYTES } from '@/lib/constants/saspay';
import { HttpError, jsonOk, withApi } from '@/server/http';
import { getSaspayConfig, verifyWebhookSignature } from '@/server/integrations/saspay';
import { logError, logInfo } from '@/server/logger';
import { handleSaspayEvent as handleOrderEvent } from '@/server/services/online-payments.service';
import { handleSaspayEvent } from '@/server/services/reservation-online-payments.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// Le traitement (vérification auprès de SasPay, base) se fait AVANT de répondre : Next 14.2 n'a pas de tâche de fond.
export const maxDuration = 30;

const bodySchema = z.object({ event: z.string().min(1).max(100).optional(), data: z.unknown() });

/** Lit le corps BRUT (la signature se calcule dessus, jamais sur un corps re-sérialisé), avec une taille maximale. */
async function readRawBody(request: Request, maxBytes: number): Promise<Buffer> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Requête trop volumineuse.');
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Requête trop volumineuse.');
  return body;
}

/**
 * Notifications de SasPay. Garde-fous dans l'ordre : paiement en ligne configuré, corps borné, signature HMAC et âge (anti-rejeu), forme du
 * corps, puis traitement idempotent. Pas de contrôle d'origine : c'est un appel de serveur à serveur, l'authentification est la signature.
 * Réponses : 2xx dès que l'événement est compris (même s'il ne mène à rien : un événement sans réservation ne doit pas être renvoyé en boucle) ;
 * 401 si la signature est mauvaise ; 5xx si une panne passagère empêche de le traiter (le prestataire réessaiera).
 */
export const POST = withApi(async (request) => {
  const config = getSaspayConfig();
  if (!config) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Notifications de paiement indisponibles.');

  const rawBody = await readRawBody(request, SASPAY_WEBHOOK_MAX_BYTES);
  const signature = verifyWebhookSignature({
    rawBody,
    signature: request.headers.get(SASPAY_HEADERS.signature),
    timestamp: request.headers.get(SASPAY_HEADERS.timestamp),
    secret: config.webhookSecret,
  });
  if (!signature.ok) {
    logInfo('saspay.webhook.rejected', { reason: signature.reason });
    throw new HttpError(401, 'UNAUTHENTICATED', 'Signature invalide.');
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new HttpError(422, 'VALIDATION_ERROR', 'Le contenu envoyé n’est pas un JSON valide.');
  }
  const body = bodySchema.parse(json);
  const event = body.event ?? request.headers.get(SASPAY_HEADERS.event) ?? '';

  try {
    let outcome: string = await handleSaspayEvent({ event, data: body.data }, config);
    if (outcome === 'unmatched') outcome = await handleOrderEvent({ event, data: body.data }, config);
    logInfo('saspay.webhook.processed', { event, outcome });
    return jsonOk({ received: true, outcome });
  } catch (error) {
    // Panne passagère (SasPay injoignable, base indisponible…) : 5xx pour que l'événement soit renvoyé. Rien n'a été enregistré à moitié (une transaction).
    logError('saspay.webhook.failed', { event }, error);
    throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Traitement impossible pour le moment.', { retryable: true });
  }
});
