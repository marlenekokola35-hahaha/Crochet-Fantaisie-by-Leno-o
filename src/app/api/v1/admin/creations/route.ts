import { creationInputSchema } from '@/lib/validation/creation.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { createCreationOrder } from '@/server/services/creations.service';

export const dynamic = 'force-dynamic';

/** Enregistre une commande de création (RM-52) : un parcours distinct de la location, sans calendrier ni caution (RM-53). */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const input = creationInputSchema.parse(await readJson(request, 10_000));
  return jsonOk(await createCreationOrder(input, admin), 201);
});
