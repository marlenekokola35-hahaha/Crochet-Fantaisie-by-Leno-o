CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Occupation"
  ADD CONSTRAINT "occupation_no_overlap"
  EXCLUDE USING gist (
    "variantId" WITH =,
    tsrange("startsAt", "blockedUntil", '[)') WITH &&
  )
  WHERE ("releasedAt" IS NULL);
