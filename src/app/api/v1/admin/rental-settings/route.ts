import { rentalSettingsSchema } from '@/lib/validation/rental-settings.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { updateRentalSettings } from '@/server/services/rental-settings.service';

export const dynamic = 'force-dynamic';

export const PUT = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  return jsonOk(await updateRentalSettings(rentalSettingsSchema.parse(await readJson(request, 2_000)), admin));
});
