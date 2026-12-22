-- v0.47 (21 déc. 2026) : type de pièce (robe, chemise, ensemble) pour les pastilles de la page collection et de l'accueil.
-- Colonne additive avec valeur par défaut : toutes les pièces existantes restent des robes.
CREATE TYPE "ProductGarment" AS ENUM ('DRESS', 'SHIRT', 'SET');
ALTER TABLE "Product" ADD COLUMN "garment" "ProductGarment" NOT NULL DEFAULT 'DRESS';
