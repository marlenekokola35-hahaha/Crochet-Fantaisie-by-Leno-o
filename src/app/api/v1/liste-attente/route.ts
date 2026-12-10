import { WAITLIST } from '@/content/teaser';
import { WAITLIST_OPEN, WAITLIST_RATE_LIMITS } from '@/lib/constants/waitlist';
import { waitlistInputSchema } from '@/lib/validation/waitlist.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { consumeRateLimit } from '@/server/services/rate-limit';
import { addWaitlistEntry } from '@/server/services/waitlist.service';

export const dynamic = 'force-dynamic';

async function enforceRateLimit(key: string, rule: { limit: number; windowSeconds: number }): Promise<void> {
  const result = await consumeRateLimit(key, rule.limit, rule.windowSeconds);
  if (!result.allowed) throw new HttpError(429, 'RATE_LIMITED', WAITLIST.rateLimited, { retryable: true, retryAfterSeconds: result.retryAfterSeconds });
}

function isHoneypotFilled(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  const value = (body as { companyFax?: unknown }).companyFax;
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Inscription à la liste d'attente du teaser. Garde-fous dans l'ordre : origine, limite par IP, champ piège
 * (faux succès, rien d'enregistré), validation (zod), limite par numéro, enregistrement. Le même succès est renvoyé
 * que le numéro soit nouveau ou déjà inscrit.
 */
export const POST = withApi(async (request) => {
  // Liste d'attente fermée (teaser abandonné) : rien n'est enregistré, la cliente est renvoyée vers WhatsApp.
  if (!WAITLIST_OPEN) throw new HttpError(503, 'SERVICE_UNAVAILABLE', WAITLIST.unavailable);
  assertSameOrigin(request);
  await enforceRateLimit(`waitlist:ip:${hashIdentifier(getClientIp(request))}`, WAITLIST_RATE_LIMITS.perIp);

  const body = await readJson(request);
  if (isHoneypotFilled(body)) {
    logInfo('waitlist.honeypot');
    return jsonOk({ registered: true }, 201);
  }

  const input = waitlistInputSchema.parse(body);
  await enforceRateLimit(`waitlist:phone:${hashIdentifier(input.phoneE164)}`, WAITLIST_RATE_LIMITS.perPhone);
  await addWaitlistEntry(input);
  return jsonOk({ registered: true }, 201);
});
