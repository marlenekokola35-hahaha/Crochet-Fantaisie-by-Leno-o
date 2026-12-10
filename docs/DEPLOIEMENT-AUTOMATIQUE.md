# Déploiement automatique des migrations (plan maj 8, lot A)

Objectif : à chaque déploiement **en production**, Vercel applique les migrations Prisma avant de construire le site, comme chez Meëra.

## 1. État du projet (7 déc. 2026) : c'est déjà en place

- `vercel.json` a déjà un `buildCommand` : en production (`VERCEL_ENV=production`) il lance `npm run build:vercel`, sinon `npm run build`. Il a aussi une tâche quotidienne `/api/cron/send-emails` à 06:00.
- `package.json` : `build:vercel` vaut `prisma generate && prisma migrate deploy && next build`. **Les migrations s'appliquent donc déjà automatiquement en production.**
- Ce qui manque : le dossier `prisma/migrations` (voir §3). Sans lui, `migrate deploy` ne crée aucune table.
- Aperçus (previews) : `npm run build`, sans toucher à la base. Une migration qui **échoue arrête** le déploiement : le site en ligne reste sur sa version précédente.

## 2. Seed au déploiement (proposition, à décider)

Meëra lance aussi le seed en production, pour que le compte propriétaire existe dès le premier déploiement. `prisma/seed.ts` est idempotent (`upsert`), refuse `SEED_DEMO` en production et réaligne le compte propriétaire sur `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Pour faire comme Meëra, remplacer `build:vercel` par :

```json
"build:vercel": "prisma generate && prisma migrate deploy && (prisma db seed || echo \"ATTENTION : le seed a echoue (voir les lignes au-dessus) ; le site est quand meme deploye.\") && next build"
```

Sinon, lancer le seed une fois à la main (`npm run db:seed` avec `ADMIN_EMAIL` et `ADMIN_PASSWORD`). Ne jamais poser `SEED_DEMO` sur Vercel.

## 3. Préalables propres à Crochet Fantaisie

1. **La migration `init` n'existe pas encore** (`docs/ETAT-DU-PROJET.md`). La générer en local, sur une branche Neon de développement : `npx prisma migrate dev --name init`, puis la committer (dossier `prisma/migrations/`).
2. **La contrainte d'exclusion** (`prisma/sql/occupation_no_overlap.sql`, CDC §9.3) doit devenir **une vraie migration** : aujourd'hui elle se lance à la main avec `psql`, donc `migrate deploy` ne la voit pas. Séquence : `npx prisma migrate dev --create-only --name occupation_no_overlap`, puis **`npm run db:occupation`** (copie le contenu du fichier SQL dans la migration vide ; elle refuse de s'exécuter si la migration initiale n'existe pas encore), puis `npx prisma migrate dev`. À la main, c'est créer `prisma/migrations/<date>_occupation_no_overlap/migration.sql` avec le contenu du fichier SQL (y compris l'extension `btree_gist` si le fichier la crée), avec une date **postérieure** à `init`.
3. **Seed idempotent**, sans robes de démonstration en production : ne **jamais** poser `SEED_DEMO` sur Vercel. Le seed tourne à chaque déploiement de production, il ne doit donc rien dupliquer.
4. **`DATABASE_URL` et `DIRECT_URL`** (si le schéma déclare `directUrl`) disponibles à la **construction** de l'environnement Production.
5. **Base déjà préparée à la main** (par `migrate dev` et `psql`) : avant le premier déploiement, marquer ses migrations comme déjà appliquées avec `npx prisma migrate resolve --applied <nom_de_la_migration>`, pour que `migrate deploy` ne les rejoue pas (la contrainte d'exclusion échouerait : elle existe déjà).

## 4. Règles de prudence

- Jamais `migrate dev` ni `migrate reset` contre la base de production.
- Retour arrière : « Instant Rollback » de Vercel remet l'ancien code, **pas l'ancienne base**. Garder les migrations **additives** (ajouter un champ avant d'en retirer un) pour que l'ancien code tourne encore sur la nouvelle base.
- Une migration destructive (suppression, renommage) se prépare d'abord sur une branche Neon.
- Aucune clé (base, Resend, Cloudinary, SasPay) dans le dépôt, dans un zip ou dans une conversation.

## 5. Tâche planifiée : une seule, quotidienne (Hobby)

Décision de lecture à confirmer : le site reste sur Vercel **Hobby**, qui n'autorise qu'**un passage par jour** (précision d'environ une heure). Meëra a retiré sa tâche toutes les 10 minutes pour cette raison.

- **Ne plus ajouter** l'entrée `/api/cron/reservations` à `*/15 * * * *` prévue à l'étape 7 : elle ferait refuser le déploiement. `docs/ETAT-DU-PROJET.md` est mis à jour en ce sens.
- Prévoir **une seule route** `/api/cron/daily` (`"schedule": "0 6 * * *"`), comme chez Meëra (`daily-job.service.ts`). Elle enchaîne les étapes dans cet ordre, et **une étape en échec n'empêche pas les suivantes** :
  1. expiration des demandes non payées (`releaseExpiredHolds`, RM-70) ;
  2. collecte des infrastructures (lot H), **avant** les e-mails pour qu'une alerte du matin parte dans le même passage ;
  3. envoi des e-mails en attente (lot C) ;
  4. newsletter (lot F) ;
  5. rétention des données (et purge des relevés de surveillance).
- Le calendrier reste juste même si l'expiration n'a lieu qu'une fois par jour : une demande échue est **libérée à la volée** à l'affichage et à la création (RM-57). Seul le statut « Demandée » peut rester affiché jusqu'au passage suivant.
- `/api/cron/reservations`, `/api/cron/send-emails` et `/api/cron/retention` restent utilisables **à la main** : `curl -H "Authorization: Bearer $CRON_SECRET" https://crochetfantaisie.com/api/cron/reservations`.
- `CRON_SECRET` défini sur Vercel (sinon les routes répondent 503).
- En attendant le lot qui apporte `/api/cron/daily`, ne rien ajouter au `vercel.json` côté tâches.

## 6. Contrôle avant le premier déploiement

- [ ] `npx prisma migrate status` : aucune migration en attente ni divergente sur la branche Neon de test.
- [ ] Déploiement d'**aperçu** réussi (il ne migre pas).
- [ ] Déploiement de **production** : journaux de construction relus (`prisma migrate deploy` : « All migrations have been successfully applied »).
- [ ] Une réservation de test créée, puis la contrainte d'exclusion vérifiée (deux demandes sur les mêmes dates : la seconde refusée).

## Mise à jour du 10 déc. 2026 : seed du catalogue réel
`build:vercel` lance désormais `prisma generate && prisma migrate deploy && (prisma db seed || echo ATTENTION…) && next build` : migrations, compte propriétaire et **robes de `prisma/seed-data/dresses.ts`** partent ensemble à chaque déploiement de production. Plus aucune robe ni réservation de démonstration (`SEED_DEMO` supprimé). Une robe déjà en base n'est jamais modifiée par le seed. Photos : `public/robes/<slug>/`.
⚠ Toujours bloquant : `prisma/migrations` n'existe pas (voir ci-dessus) ; sans la migration `init`, `migrate deploy` ne crée aucune table et le seed échoue.
