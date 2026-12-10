import { blockInputSchema } from '@/lib/validation/block.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { createBlock } from '@/server/services/blocks.service';

export const dynamic = 'force-dynamic';

/** Bloque un exemplaire (entretien, retouche, confection, usage personnel) : même contrainte d'exclusion que les réservations (RM-11). */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const input = blockInputSchema.parse(await readJson(request, 5_000));
  return jsonOk(await createBlock(input, admin), 201);
});
