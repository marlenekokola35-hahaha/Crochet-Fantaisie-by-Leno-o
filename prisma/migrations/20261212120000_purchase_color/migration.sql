-- v0.21 (12 déc. 2026) : prix d'achat (bouton « Acheter ») et couleur (pastille) d'une robe. Colonnes facultatives, additives.
ALTER TABLE "Product" ADD COLUMN "purchasePrice" INTEGER,
ADD COLUMN "colorHex" TEXT;
