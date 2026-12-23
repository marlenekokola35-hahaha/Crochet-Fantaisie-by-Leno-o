import { earliestPickupDay } from '@/lib/rental/availability';
import { getPublicDress, getRentalSettings } from '@/server/services/rental-catalog.queries';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const now = new Date();
  const [dress, rental] = await Promise.all([getPublicDress(params.slug, now), getRentalSettings()]);
  return Response.json({ sizes: dress?.sizes ?? [], earliestDayIso: earliestPickupDay(now, rental, 'AVAILABLE').toISOString() });
}
