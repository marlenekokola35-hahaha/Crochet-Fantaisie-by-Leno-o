import { NEWSLETTER_RATE_LIMITS } from '@/lib/constants/newsletter';
import { newsletterSubscribeSchema } from '@/lib/validation/newsletter.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { subscribeToNewsletter } from '@/server/services/newsletter.service';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

const RATE_LIMITED_MESSAGE = 'Trop de demandes pour le moment. Réessayez dans quelques minutes.';

async function enforce(key: string, rule: { limit: number; windowSeconds: number }): Promise<void> {
  const result = await consumeRateLimit(key, rule.limit, rule.windowSeconds);
  if (!result.allowed) throw new HttpError(429, 'RATE_LIMITED', RATE_LIMITED_MESSAGE, { retryable: true, retryAfterSeconds: result.retryAfterSeconds });
}

/** Champ piège : un humain ne le voit pas, un robot le remplit. Il est retiré du corps avant la validation. */
function splitHoneypot(body: unknown): { honeypotFilled: boolean; rest: unknown } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { honeypotFilled: false, rest: body };
  const { companyFax, ...rest } = body as Record<string, unknown>;
  return { honeypotFilled: typeof companyFax === 'string' && companyFax.trim() !== '', rest };
}

/**
 * Inscription à la newsletter (pied de page). Garde-fous dans l'ordre : origine, limite par IP, corps, champ piège (faux succès, rien d'envoyé),
 * validation (la case de consentement doit être cochée), limite par adresse, puis inscription. La réponse est IDENTIQUE que l'adresse soit
 * nouvelle, déjà inscrite ou désabonnée : le formulaire ne permet pas de savoir qui est inscrit.
 */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  await enforce(`newsletter:ip:${hashIdentifier(getClientIp(request))}`, NEWSLETTER_RATE_LIMITS.perIp);

  const { honeypotFilled, rest } = splitHoneypot(await readJson(request, 2_000));
  if (honeypotFilled) {
    logInfo('newsletter.honeypot');
    return jsonOk({ status: 'pending' }, 202);
  }

  const input = newsletterSubscribeSchema.parse(rest);
  await enforce(`newsletter:who:${hashIdentifier(input.email)}`, NEWSLETTER_RATE_LIMITS.perAddress);
  await subscribeToNewsletter({ email: input.email, source: input.source });
  return jsonOk({ status: 'pending' }, 202);
});
