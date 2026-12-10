import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, withApi } from '@/server/http';
import { releaseBlock } from '@/server/services/blocks.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Libère un blocage : les dates redeviennent libres, la ligne reste dans l'historique. */
export const DELETE = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  await releaseBlock(params.id, admin);
  return jsonOk({});
});
