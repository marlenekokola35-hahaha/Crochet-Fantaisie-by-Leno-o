import { creationActionSchema } from '@/lib/validation/creation.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { applyCreationAction } from '@/server/services/creations.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Porte unique d'écriture sur une commande de création : étape, paiement, annulation de ligne, annulation, note. */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const action = creationActionSchema.parse(await readJson(request, 10_000));
  return jsonOk(await applyCreationAction(params.id, action, admin));
});
