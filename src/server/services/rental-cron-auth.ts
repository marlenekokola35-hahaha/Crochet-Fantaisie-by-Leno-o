import { timingSafeEqual } from 'node:crypto';

// Authentification de la tâche planifiée (Vercel Cron) : Vercel envoie `Authorization: Bearer <CRON_SECRET>` quand la variable existe.
// Sans secret configuré, la route REFUSE de s'exécuter (503) : une tâche ouverte à tous ne doit jamais être le comportement par défaut.

export type CronVerdict = 'ok' | 'unconfigured' | 'denied';

export function checkCronAuth(authorization: string | null, secret: string | undefined): CronVerdict {
  if (!secret) return 'unconfigured';
  if (!authorization) return 'denied';
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  // Comparaison en temps constant ; les longueurs différentes sont refusées avant (timingSafeEqual exige des tailles égales).
  if (expected.length !== received.length) return 'denied';
  return timingSafeEqual(expected, received) ? 'ok' : 'denied';
}
