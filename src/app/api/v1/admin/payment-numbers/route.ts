import { paymentNumbersSchema } from '@/lib/validation/payment-numbers.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { updatePaymentNumbers } from '@/server/services/payment-numbers.service';

export const dynamic = 'force-dynamic';

export const PUT = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  await updatePaymentNumbers(paymentNumbersSchema.parse(await readJson(request, 2_000)), admin);
  return jsonOk({});
});
