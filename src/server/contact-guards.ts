import { CONTACT_RATE_LIMITED_MESSAGE } from '@/content/contact-messages';
import { HttpError } from '@/server/http';
import { consumeRateLimit } from '@/server/services/rate-limit';

// Garde-fous communs aux deux routes qui reçoivent un message de cliente (`/api/v1/contact` et `/api/v1/messages`).

export async function enforceRateLimit(key: string, rule: { limit: number; windowSeconds: number }, message: string = CONTACT_RATE_LIMITED_MESSAGE): Promise<void> {
  const result = await consumeRateLimit(key, rule.limit, rule.windowSeconds);
  if (!result.allowed) {
    throw new HttpError(429, 'RATE_LIMITED', message, { retryable: true, retryAfterSeconds: result.retryAfterSeconds });
  }
}

/** Chemin de la page d'où vient la requête (en-tête Referer), sans domaine ni paramètre ; null si illisible. */
export function pathOfReferer(referer: string | null): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).pathname;
  } catch {
    return null;
  }
}

/** Champ piège : un humain ne le voit pas, un robot le remplit. */
export function isHoneypotFilled(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  const value = (body as { companyFax?: unknown }).companyFax;
  return typeof value === 'string' && value.trim() !== '';
}
