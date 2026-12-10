-- Contrainte anti-chevauchement des occupations (CDC §9.3). Prisma ne sait pas générer les contraintes d'exclusion :
-- elle s'ajoute en SQL, dans une migration créée juste après la migration initiale.
--
--   npx prisma migrate dev --name init                                   (crée les tables)
--   npx prisma migrate dev --create-only --name occupation_no_overlap    (migration vide)
--   → copier le contenu de ce fichier dans prisma/migrations/<date>_occupation_no_overlap/migration.sql
--   npx prisma migrate dev                                               (l'applique)
--
-- Les deux colonnes restent de simples DateTime : Prisma les lit et les écrit sans type spécial.
-- Intervalle semi-ouvert [) : finir à 10 h et commencer à 10 h n'est PAS un conflit (RM-10).
-- Une occupation libérée (releasedAt non nul) garde sa ligne mais ne bloque plus.
-- L'erreur PostgreSQL 23P01 est interceptée par le service et devient une réponse 409 « Ces dates viennent d'être prises ».

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Occupation"
  ADD CONSTRAINT "occupation_no_overlap"
  EXCLUDE USING gist (
    "variantId" WITH =,
    tstzrange("startsAt", "blockedUntil", '[)') WITH &&
  )
  WHERE ("releasedAt" IS NULL);
