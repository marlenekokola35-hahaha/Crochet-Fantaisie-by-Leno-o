import { jsonOk, withApi } from '@/server/http';
import { expireStaleHolds } from '@/server/services/hold-expiry.service';
import { checkCronAuth } from '@/server/services/rental-cron-auth';

export const dynamic = 'force-dynamic';

const refuse = (status: number, message: string): Response =>
  new Response(JSON.stringify({ ok: false, error: { message } }), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/**
 * Tâche planifiée (vercel.json) : fait expirer les demandes non payées dont le blocage est échu (RM-13, RM-57). Filet des deux libérations à la
 * volée : elle ne change rien à ce que voit la cliente, elle tient à jour les statuts du back-office.
 */
export const GET = withApi(async (request) => {
  const verdict = checkCronAuth(request.headers.get('authorization'), process.env.CRON_SECRET);
  if (verdict === 'unconfigured') return refuse(503, 'CRON_SECRET n’est pas défini : la tâche ne s’exécute pas.');
  if (verdict === 'denied') return refuse(401, 'Accès refusé.');
  return jsonOk(await expireStaleHolds());
});
