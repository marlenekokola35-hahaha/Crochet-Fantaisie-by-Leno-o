import { requireOwnerApi } from '@/server/auth/guards';
import { withApi } from '@/server/http';
import { listWaitlist, waitlistToCsv } from '@/server/services/waitlist.service';

export const dynamic = 'force-dynamic';

/** Export CSV de la liste d'attente (propriétaire uniquement). */
export const GET = withApi(async () => {
  await requireOwnerApi();
  const { rows } = await listWaitlist();
  const day = new Date().toISOString().slice(0, 10);
  return new Response(waitlistToCsv(rows), {
    status: 200,
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="liste-attente-${day}.csv"`, 'cache-control': 'no-store' },
  });
});
