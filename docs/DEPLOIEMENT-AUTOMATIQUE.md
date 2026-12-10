# Déploiement automatique des migrations (plan maj 8, lot A)

Objectif : à chaque déploiement **en production**, Vercel applique les migrations Prisma avant de construire le site, comme chez Meëra.

## 1. État du projet (7 déc. 2026) : c'est déjà en place

- `vercel.json` a déjà un `buildCommand` : en production (`VERCEL_ENV=production`) il lance `npm run build:vercel`, sinon `npm run build`. Il a aussi une tâche quotidienne `/api/cron/send-emails` à 06:00.
- `package.json` : `build:vercel` vaut `prisma generate && prisma migrate deploy && next build`. **Les migrations s'appliquent donc déjà automatiquement en production.**
- Les migrations `20261210145000_init` et `20261210145100_occupation_no_overlap` sont maintenant générées et versionnées. Elles n'ont pas encore été appliquées à Neon : tester d'abord sur une branche de développement. `migrate deploy` applique les migrations présentes, il ne les génère pas.
- Aperçus (previews) : `npm run build`, sans toucher à la base. Une migration qui **échoue arrête** le déploiement : le site en ligne reste sur sa version précédente.

## 2. Seed au déploiement (proposition, à décider)

Meëra lance aussi le seed en production, pour que le compte propriétaire existe dès le premier déploiement. `prisma/seed.ts` est idempotent (`upsert`), refuse `SEED_DEMO` en production et réaligne le compte propriétaire sur `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Pour faire comme Meëra, remplacer `build:vercel` par :

```json
"build:vercel": "prisma generate && prisma migrate deploy && (prisma db seed || echo \"ATTENTION : le seed a echoue (voir les lignes au-dessus) ; le site est quand meme deploye.\") && next build"
```

Sinon, lancer le seed une fois à la main (`npm run db:seed` avec `ADMIN_EMAIL` et `ADMIN_PASSWORD`). Ne jamais poser `SEED_DEMO` sur Vercel.

## 3. Préalables propres à Crochet Fantaisie

1. **Migration initiale** : `prisma/migrations/20261210145000_init/migration.sql` a été générée depuis le schéma Prisma. Sur une branche Neon de développement, appliquer et vérifier les migrations avec `npx prisma migrate deploy` avant tout déploiement en production.
2. **Contrainte d'exclusion** : elle est maintenant une migration SQL versionnée, `prisma/migrations/20261210145100_occupation_no_overlap/migration.sql`, exécutée après `init`. Elle crée `btree_gist` et utilise `tsrange`, correspondant aux colonnes `TIMESTAMP(3)` générées par Prisma. Le fichier source reste `prisma/sql/occupation_no_overlap.sql`.
3. **Seed idempotent**, sans robes de démonstration en production : ne **jamais** poser `SEED_DEMO` sur Vercel. Le seed tourne à chaque déploiement de production, il ne doit donc rien dupliquer.
4. **`DATABASE_URL` et `DIRECT_URL`** (si le schéma déclare `directUrl`) disponibles à la **construction** de l'environnement Production.
5. **Base déjà préparée à la main** : ne pas lancer automatiquement ces migrations sans vérifier l'état complet du schéma. Si la base contient déjà des tables, comparer son schéma à `init` et résoudre explicitement l'historique avec `prisma migrate resolve`; ne jamais marquer une migration appliquée sans avoir vérifié que son contenu existe déjà.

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
⚠ Les fichiers de migration sont générés mais pas encore appliqués à Neon. Vérifier d'abord leur application sur une branche Neon de test; ensuite, le déploiement de production les appliquera automatiquement via `migrate deploy`.
