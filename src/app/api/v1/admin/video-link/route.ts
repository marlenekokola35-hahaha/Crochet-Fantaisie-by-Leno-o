import { videoLinkCheckSchema } from '@/lib/validation/video.schema';
import { providerLabel } from '@/lib/video-link';
import { requireAdminApi } from '@/server/auth/guards';
import { HttpError, assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { resolveVideoLink } from '@/server/integrations/video-link';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

const CHECKS_PER_HOUR = 120;

/**
 * Vérifie un lien collé et dit ce qu'il est (YouTube, TikTok, Instagram, autre), pour que le formulaire réponde AVANT l'enregistrement. Un lien court
 * TikTok est suivi ici, avec les garde-fous de `integrations/video-link.ts`. Rien n'est enregistré.
 */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const limit = await consumeRateLimit(`video-link:${admin.id}`, CHECKS_PER_HOUR, 3600);
  if (!limit.allowed) throw new HttpError(429, 'RATE_LIMITED', 'Trop de vérifications de liens. Réessaie dans quelques minutes.', { retryable: true, retryAfterSeconds: limit.retryAfterSeconds });

  const { url } = videoLinkCheckSchema.parse(await readJson(request, 3_000));
  const result = await resolveVideoLink(url);
  if (result.kind === 'error') throw new HttpError(422, 'VALIDATION_ERROR', result.message, { fields: { link: [result.message] } });
  const { provider, canonicalUrl, embeddable } = result.link;
  return jsonOk({ provider, providerName: providerLabel(provider, canonicalUrl), canonicalUrl, embeddable });
});
