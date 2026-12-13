/**
 * Seed idempotent : relancer `npm run db:seed` ne duplique rien et n'écrase aucun réglage existant.
 *
 *   ADMIN_EMAIL / ADMIN_PASSWORD   obligatoires : compte propriétaire (les mêmes variables que le serveur lit à la connexion).
 *                                  Anciens noms SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD acceptés si les nouveaux sont absents.
 *   ADMIN_NAME (ou SEED_ADMIN_NAME), SEED_STORE_NAME, SEED_SELLER_WHATSAPP   facultatifs (WhatsApp : +225 07 09 06 25 50, la marque, par défaut)
 *   SEED_CONTACT_EMAIL, SEED_INSTAGRAM_URL, SEED_TIKTOK_URL, SEED_FACEBOOK_URL   facultatifs (landing, pied de page)
 *   Catalogue : `prisma/seed-data/dresses.ts` (robes réelles, aucune démonstration).
 *
 * L'environnement fait foi : si le compte existe déjà avec un autre mot de passe, il est réaligné sur ADMIN_PASSWORD
 * et les sessions ouvertes sont fermées. Seul le hash bcrypt est enregistré en base.
 */
import { PrismaClient, ZoneType } from '@prisma/client';
import { BRAND_CONTACT } from '../src/content/teaser';
import { readEnvAdminConfig, syncEnvAdmin } from '../src/server/auth/env-admin';
import { CATALOG_DRESSES } from './seed-data/dresses';

const prisma = new PrismaClient();

// Les 13 communes du district d'Abidjan. Frais à null = « à confirmer ».
// À ajuster selon la réponse C1 du questionnaire (communes réellement desservies).
const ABIDJAN_COMMUNES = [
  'Abobo', 'Adjamé', 'Anyama', 'Attécoubé', 'Bingerville', 'Cocody', 'Koumassi',
  'Marcory', 'Plateau', 'Port-Bouët', 'Songon', 'Treichville', 'Yopougon',
];

const PLACEHOLDER_WHATSAPP = 'À configurer';

/**
 * Numéro WhatsApp de la MARQUE (CDC D-42, 11 déc. 2026) : +225 07 09 06 25 50. Source unique : `BRAND_CONTACT.phone` (celui du héros de l'accueil),
 * mis en forme lisible pour le réglage « WhatsApp » du back-office (il sert aussi aux contrats PDF et aux e-mails). Le numéro personnel
 * enregistré avant le 12 déc. 2026 est remplacé UNE fois par la migration `20261212100000_brand_whatsapp` ; ensuite la vendeuse reste libre de
 * le changer dans « Réglages » sans que chaque déploiement ne l'écrase.
 */
const BRAND_WHATSAPP = BRAND_CONTACT.phone.replace(/^(\+225)(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5 $6');

/** Adresse https facultative : une valeur invalide fait échouer le seed plutôt que d'afficher un lien cassé. */
function optionalUrl(name: string): string | null {
  const value = process.env[name]?.trim();
  if (!value) return null;
  const url = new URL(value); // lève une erreur si ce n'est pas une adresse
  if (url.protocol !== 'https:') throw new Error(`${name} doit commencer par https://`);
  return url.toString();
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable manquante : ${name}`);
  return value;
}

async function seedAdmin() {
  const config = readEnvAdminConfig({
    ADMIN_EMAIL: process.env.ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD,
    ADMIN_NAME: process.env.ADMIN_NAME || process.env.SEED_ADMIN_NAME,
  });
  if (config.status === 'absent') throw new Error('Variables manquantes : ADMIN_EMAIL et ADMIN_PASSWORD (voir .env.example).');
  if (config.status === 'invalid') throw new Error(config.problems.join(' '));

  const result = await syncEnvAdmin(prisma, config);
  const messages = {
    created: 'Compte admin créé.',
    updated: 'Compte admin mis à jour d’après l’environnement (mot de passe, nom ou rôle) ; sessions ouvertes fermées si le mot de passe a changé.',
    unchanged: 'Compte admin déjà à jour : inchangé.',
  } as const;
  console.info(messages[result]);
  return config.email;
}

async function seedSettings(notificationEmail: string) {
  // `update: {}` : on ne réécrase jamais des paramètres déjà saisis par la vendeuse.
  await prisma.storeSettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      storeName: process.env.SEED_STORE_NAME?.trim() || 'CROCHET FANTAISIE',
      sellerWhatsApp: process.env.SEED_SELLER_WHATSAPP?.trim() || BRAND_WHATSAPP,
      notificationEmail,
      contactEmail: process.env.SEED_CONTACT_EMAIL?.trim() || null,
      instagramUrl: optionalUrl('SEED_INSTAGRAM_URL'),
      tiktokUrl: optionalUrl('SEED_TIKTOK_URL'),
      facebookUrl: optionalUrl('SEED_FACEBOOK_URL'),
    },
  });
  // Réglage jamais renseigné (valeur provisoire d'une ancienne installation) : on met le numéro de la marque. Une valeur saisie par la vendeuse n'est jamais touchée.
  await prisma.storeSettings.updateMany({ where: { id: 'singleton', sellerWhatsApp: PLACEHOLDER_WHATSAPP }, data: { sellerWhatsApp: BRAND_WHATSAPP } });
}

async function seedZones() {
  for (const [position, name] of ABIDJAN_COMMUNES.entries()) {
    await prisma.deliveryZone.upsert({
      where: { type_name: { type: ZoneType.ABIDJAN, name } },
      update: {},
      create: { type: ZoneType.ABIDJAN, name, position, fee: null },
    });
  }
}

/**
 * Catalogue réel (décision du 10 déc. 2026 : plus de robes de démonstration). Les robes sont décrites dans
 * `prisma/seed-data/dresses.ts` et leurs photos dans `public/robes/<slug>/` : tout part avec le déploiement
 * (`npm run build:vercel` lance les migrations puis ce seed).
 * Règle : une robe qui existe déjà (même `slug`) n'est JAMAIS modifiée par le seed, pour ne pas écraser ce que Leno'o a changé dans
 * /admin/robes ; pour corriger une robe, le faire dans l'admin (ou changer le `slug` pour en créer une nouvelle).
 */
async function seedCatalog() {
  let created = 0;
  for (const [sortOrder, dress] of CATALOG_DRESSES.entries()) {
    const existing = await prisma.product.findUnique({ where: { slug: dress.slug }, select: { id: true } });
    if (existing) continue;
    const { sizes, images, published, ...fields } = dress;
    await prisma.product.create({
      data: {
        ...fields,
        kind: 'RENTAL',
        // Colonne de vente de la boutique d'origine (V2), obligatoire en base : reprend le prix de 24 h.
        price: dress.price24h ?? 0,
        status: published ? 'PUBLISHED' : 'DRAFT',
        publishedAt: published ? new Date() : null,
        sortOrder,
        images: {
          create: images.map((image, position) => ({
            url: image.src,
            publicId: `seed/${dress.slug}/${position + 1}`, // fichier du site, pas Cloudinary : `npm run media:sync` pourra les y envoyer plus tard
            alt: image.alt,
            position,
          })),
        },
        variants: {
          create: sizes.map((size, position) => ({
            label: size.size,
            size: size.size,
            measurements: size.measurements,
            isAdjustable: size.isAdjustable,
            bufferHours: 24,
            position,
          })),
        },
      },
    });
    created += 1;
  }
  console.info(CATALOG_DRESSES.length === 0 ? 'Catalogue : aucune robe dans prisma/seed-data/dresses.ts (rien à créer).' : `Catalogue : ${created} robe(s) créée(s), ${CATALOG_DRESSES.length - created} déjà présente(s).`);
}

/**
 * Collections de départ (v0.21) : « Soirée » et « Au crochet ». Créées seulement si leur lien n'existe pas encore ; jamais modifiées ensuite
 * (nom, image et ordre se changent dans /admin/categories).
 */
const STARTER_COLLECTIONS = [
  { name: 'Soirée', slug: 'soiree', position: 1, description: 'Robes pour vos soirées, galas et cérémonies.' },
  { name: 'Au crochet', slug: 'au-crochet', position: 2, description: 'Créations entièrement crochetées à la main par Leno’o.' },
] as const;

async function seedCollections() {
  for (const collection of STARTER_COLLECTIONS) {
    await prisma.category.upsert({ where: { slug: collection.slug }, update: {}, create: { ...collection } });
  }
  console.info(`Collections : ${STARTER_COLLECTIONS.map((collection) => collection.name).join(', ')} (créées si absentes).`);
}

async function main() {
  const adminEmail = await seedAdmin();
  await seedSettings(adminEmail);
  await seedZones();
  await seedCollections();
  await seedCatalog();
  console.info('Seed terminé.');
}

main()
  .catch((error) => {
    // Le message de zod / Prisma ne contient pas la valeur du mot de passe.
    console.error('Seed échoué :', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
