// Remplit la migration créée par `npx prisma migrate dev --create-only --name occupation_no_overlap` avec le SQL de la contrainte
// anti-chevauchement des occupations (CDC §9.3, prisma/sql/occupation_no_overlap.sql). Prisma ne sait pas générer une contrainte
// d'exclusion : sans cette migration, `prisma migrate deploy` ne la verrait pas et la base de production ne la porterait pas.
//
// Ordre (voir docs/DEPLOIEMENT-AUTOMATIQUE.md) :
//   1. npx prisma migrate dev --name init                                   (crée les tables)
//   2. npx prisma migrate dev --create-only --name occupation_no_overlap    (migration vide)
//   3. npm run db:occupation                                                (ce script : y copie le SQL)
//   4. npx prisma migrate dev                                               (l'applique)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS = 'prisma/migrations';
const SOURCE = 'prisma/sql/occupation_no_overlap.sql';
const MARKER = 'occupation_no_overlap';

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!existsSync(SOURCE)) fail(`${SOURCE} est introuvable.`);
if (!existsSync(MIGRATIONS)) fail("Le dossier prisma/migrations n'existe pas : créez d'abord la migration initiale (npx prisma migrate dev --name init).");

const folders = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const target = folders.filter((name) => name.endsWith(`_${MARKER}`));
if (target.length === 0) fail("Aucune migration « occupation_no_overlap » : créez-la d'abord (npx prisma migrate dev --create-only --name occupation_no_overlap).");
if (target.length > 1) fail(`Plusieurs migrations « ${MARKER} » : ${target.join(', ')}. Gardez-en une seule.`);

const folder = target[0];
const earlier = folders.filter((name) => name < folder && !name.endsWith(`_${MARKER}`));
if (earlier.length === 0) fail("La migration initiale doit exister AVANT la contrainte (la table « Occupation » n'existerait pas encore).");

const file = join(MIGRATIONS, folder, 'migration.sql');
const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
if (current.includes('EXCLUDE USING gist')) {
  console.log(`✓ ${file} contient déjà la contrainte : rien à faire.`);
  process.exit(0);
}

writeFileSync(file, readFileSync(SOURCE, 'utf8'));
console.log(`✓ ${file} rempli avec ${SOURCE}.`);
console.log("  Appliquez-la : npx prisma migrate dev");
