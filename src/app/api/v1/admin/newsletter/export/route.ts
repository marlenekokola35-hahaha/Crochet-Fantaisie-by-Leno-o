import { requireOwnerApi } from '@/server/auth/guards';
import { withApi } from '@/server/http';
import { listAllSubscribers, subscribersToCsv } from '@/server/services/newsletter.service';

export const dynamic = 'force-dynamic';

/** Export CSV des abonnées (propriétaire uniquement). */
export const GET = withApi(async () => {
  await requireOwnerApi();
  const day = new Date().toISOString().slice(0, 10);
  return new Response(subscribersToCsv(await listAllSubscribers()), {
    status: 200,
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="newsletter-${day}.csv"`, 'cache-control': 'no-store' },
  });
});
