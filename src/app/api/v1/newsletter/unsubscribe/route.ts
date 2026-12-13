import { NEWSLETTER_RATE_LIMITS } from '@/lib/constants/newsletter';
import { newsletterUnsubscribeSchema } from '@/lib/validation/newsletter.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { HttpError, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { unsubscribeFromNewsletter } from '@/server/services/newsletter.service';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Désabonnement. Deux entrées :
 *  - le bouton de la page de désabonnement : corps JSON { token } ;
 *  - le bouton « Se désabonner » de la messagerie (Gmail, Apple Mail…, RFC 8058, en-tête List-Unsubscribe-Post) : POST sur l'adresse de
 *    l'e-mail, jeton dans `?t=`, corps `List-Unsubscribe=One-Click`.
 * Pas de contrôle d'origine : une messagerie n'en envoie pas. Ce qui protège l'action est le jeton, propre à chaque abonnée, impossible à deviner,
 * et qui ne permet RIEN d'autre que de se désabonner.
 */
export const POST = withApi(async (request) => {
  const limit = await consumeRateLimit(`newsletter:unsub:${hashIdentifier(getClientIp(request))}`, NEWSLETTER_RATE_LIMITS.unsubscribePerIp.limit, NEWSLETTER_RATE_LIMITS.unsubscribePerIp.windowSeconds);
  if (!limit.allowed) throw new HttpError(429, 'RATE_LIMITED', 'Trop de demandes pour le moment. Réessayez dans quelques minutes.', { retryable: true, retryAfterSeconds: limit.retryAfterSeconds });

  const fromQuery = new URL(request.url).searchParams.get('t');
  const token = fromQuery ?? newsletterUnsubscribeSchema.parse(await readJson(request, 500)).token;

  const result = await unsubscribeFromNewsletter(token);
  if (result === 'invalid') throw new HttpError(404, 'NOT_FOUND', 'Ce lien de désabonnement n’est pas reconnu.');
  return jsonOk({ result });
});
