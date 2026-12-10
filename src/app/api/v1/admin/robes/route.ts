import { dressInputSchema } from '@/lib/validation/dress.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { createDress } from '@/server/services/dresses-admin.service';

export const dynamic = 'force-dynamic';

/** Création d'une robe et de ses exemplaires (CDC §7.1). 20 exemplaires, 6 photos et leurs textes tiennent largement sous 100 Ko. */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  await requireAdminApi();
  const input = dressInputSchema.parse(await readJson(request, 100_000));
  return jsonOk(await createDress(input), 201);
});
