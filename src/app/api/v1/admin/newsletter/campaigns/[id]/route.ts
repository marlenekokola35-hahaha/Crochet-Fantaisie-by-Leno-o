import { newsletterCampaignSchema } from '@/lib/validation/newsletter.schema';
import { requireOwnerApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { deleteCampaign, updateCampaign } from '@/server/services/newsletter-campaign.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Modifie un brouillon (une campagne lancée ne se modifie plus). */
export const PUT = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireOwnerApi();
  await updateCampaign(params.id, newsletterCampaignSchema.parse(await readJson(request, 12_000)));
  return jsonOk({});
});

/** Supprime un brouillon. */
export const DELETE = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireOwnerApi();
  await deleteCampaign(params.id);
  return jsonOk({});
});
