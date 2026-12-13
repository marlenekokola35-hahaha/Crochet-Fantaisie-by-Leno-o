import { requireOwnerApi } from '@/server/auth/guards';
import { HttpError, assertSameOrigin, jsonOk, withApi } from '@/server/http';
import { sendCampaignTest } from '@/server/services/newsletter-campaign.service';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

const TESTS_PER_HOUR = 10;

interface RouteContext {
  params: { id: string };
}

/** Envoie UN exemplaire d'essai à l'adresse du compte connecté, jamais à la liste. */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireOwnerApi();
  const limit = await consumeRateLimit(`newsletter:test:${admin.id}`, TESTS_PER_HOUR, 3600);
  if (!limit.allowed) throw new HttpError(429, 'RATE_LIMITED', 'Trop d’essais. Réessayez dans quelques minutes.', { retryable: true, retryAfterSeconds: limit.retryAfterSeconds });
  await sendCampaignTest(params.id, admin.email);
  return jsonOk({ sentTo: admin.email });
});
