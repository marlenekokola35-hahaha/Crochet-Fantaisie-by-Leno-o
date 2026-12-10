import { dressInputSchema } from '@/lib/validation/dress.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { deleteDress, updateDress } from '@/server/services/dresses-admin.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export const PUT = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi();
  const input = dressInputSchema.parse(await readJson(request, 100_000));
  return jsonOk(await updateDress(params.id, input));
});

export const DELETE = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi();
  await deleteDress(params.id);
  return jsonOk({});
});
