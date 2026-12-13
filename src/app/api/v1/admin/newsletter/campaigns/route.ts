import { newsletterCampaignSchema } from '@/lib/validation/newsletter.schema';
import { requireOwnerApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { createCampaign } from '@/server/services/newsletter-campaign.service';

export const dynamic = 'force-dynamic';

/** Crée un brouillon de campagne (propriétaire uniquement). */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireOwnerApi();
  const input = newsletterCampaignSchema.parse(await readJson(request, 12_000));
  return jsonOk(await createCampaign(input, admin), 201);
});
