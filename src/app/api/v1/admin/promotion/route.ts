import { revalidatePath } from 'next/cache';
import { promotionSchema } from '@/lib/shop/promotion';
import { requireAdminApi } from '@/server/auth/guards';
import { HttpError, assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { savePromotion } from '@/server/services/promotion.service';

export const dynamic = 'force-dynamic';

export const PUT = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  if (admin.role !== 'OWNER') throw new HttpError(403, 'FORBIDDEN', 'Réservé au compte propriétaire.');
  await savePromotion(promotionSchema.parse(await readJson(request, 2_000)));
  revalidatePath('/', 'layout');
  return jsonOk({});
});
