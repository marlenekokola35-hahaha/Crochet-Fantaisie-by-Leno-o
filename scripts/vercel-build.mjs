// Build de production Vercel : Prisma generate → migrations → seed → next build.
// Neon met la base en veille : Prisma n'attend que 5 s par défaut et échoue en P1001 pendant le réveil.
// On allonge ce délai et on réessaie les migrations. Une base supprimée ou une mauvaise URL échoue toujours.
import { spawnSync } from 'node:child_process';

const CONNECT_TIMEOUT_S = 30;
const RETRY_DELAYS_MS = [5_000, 10_000, 20_000];

for (const name of ['DATABASE_URL', 'DIRECT_URL']) {
  const url = process.env[name];
  if (url && !/[?&]connect_timeout=/.test(url)) {
    process.env[name] = `${url}${url.includes('?') ? '&' : '?'}connect_timeout=${CONNECT_TIMEOUT_S}`;
  }
}

/** Lance une commande fixe, affiche sa sortie et la renvoie pour analyse. */
function run(command) {
  const result = spawnSync(command, { shell: true, encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'], maxBuffer: 20 * 1024 * 1024 });
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

/** Lance une commande dont la sortie s'affiche en direct. */
const stream = (command) => spawnSync(command, { shell: true, stdio: 'inherit' }).status === 0;

async function migrate() {
  for (let attempt = 0; ; attempt += 1) {
    const { ok, output } = run('prisma migrate deploy');
    if (ok) return;
    const unreachable = /P100[12]/.test(output);
    const delay = RETRY_DELAYS_MS[attempt];
    if (!unreachable || delay === undefined) {
      if (unreachable) {
        console.error('\nBase Neon injoignable. Vérifie sur console.neon.tech : projet et branche existants, quota non dépassé,');
        console.error('puis que DATABASE_URL et DIRECT_URL sur Vercel sont les chaînes de connexion actuelles.');
      }
      process.exit(1);
    }
    console.warn(`Base injoignable, nouvel essai dans ${delay / 1000} s…`);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

if (!stream('prisma generate')) process.exit(1);
await migrate();
if (!stream('prisma db seed')) console.warn('ATTENTION : seed échoué (ADMIN_EMAIL et ADMIN_PASSWORD définis sur Vercel ?)');
if (!stream('next build')) process.exit(1);
