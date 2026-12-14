import { z } from 'zod';
import { requireOwnerApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { purgeTrashed, setTrashed } from '@/server/services/corbeille.service';

export const dynamic = 'force-dynamic';

const body = z.object({ kind: z.enum(['order', 'reservation', 'creation', 'customer']), ids: z.array(z.string().min(1).max(60)).min(1).max(200), trashed: z.boolean(), purge: z.boolean().optional() }).strict();

export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireOwnerApi();
  const input = body.parse(await readJson(request));
  if (input.purge) return jsonOk(await purgeTrashed(input.kind, input.ids, admin.id));
  return jsonOk(await setTrashed(input.kind, input.ids, input.trashed, admin.id));
});
