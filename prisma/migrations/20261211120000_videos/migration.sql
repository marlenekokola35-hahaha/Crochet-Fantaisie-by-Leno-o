-- Lot D : vidéos et liens (fichier Cloudinary, YouTube, TikTok, Instagram ou autre lien), à l'accueil, sur la fiche d'une robe et sur une commande de création.
-- Migration additive : aucune table existante n'est modifiée.

-- CreateEnum
CREATE TYPE "VideoSlot" AS ENUM ('HOME_HERO', 'HOME_GALLERY', 'DRESS', 'CREATION');

-- CreateEnum
CREATE TYPE "VideoSource" AS ENUM ('UPLOAD', 'LINK');

-- CreateEnum
CREATE TYPE "VideoProvider" AS ENUM ('CLOUDINARY', 'YOUTUBE', 'TIKTOK', 'INSTAGRAM', 'OTHER');

-- CreateTable
CREATE TABLE "SiteVideo" (
    "id" TEXT NOT NULL,
    "slot" "VideoSlot" NOT NULL,
    "source" "VideoSource" NOT NULL,
    "provider" "VideoProvider" NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "externalId" TEXT,
    "productId" TEXT,
    "creationOrderId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteVideo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteVideo_slot_isPublished_position_idx" ON "SiteVideo"("slot", "isPublished", "position");

-- CreateIndex
CREATE INDEX "SiteVideo_productId_isPublished_position_idx" ON "SiteVideo"("productId", "isPublished", "position");

-- CreateIndex
CREATE INDEX "SiteVideo_creationOrderId_idx" ON "SiteVideo"("creationOrderId");

-- AddForeignKey
ALTER TABLE "SiteVideo" ADD CONSTRAINT "SiteVideo_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteVideo" ADD CONSTRAINT "SiteVideo_creationOrderId_fkey" FOREIGN KEY ("creationOrderId") REFERENCES "CreationOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Cohérence de l'emplacement : une vidéo de robe désigne une robe, une vidéo de création désigne une commande, les autres ne désignent rien.
ALTER TABLE "SiteVideo" ADD CONSTRAINT "SiteVideo_slot_target_check" CHECK (
  ("slot" = 'DRESS' AND "productId" IS NOT NULL AND "creationOrderId" IS NULL)
  OR ("slot" = 'CREATION' AND "creationOrderId" IS NOT NULL AND "productId" IS NULL)
  OR ("slot" IN ('HOME_HERO', 'HOME_GALLERY') AND "productId" IS NULL AND "creationOrderId" IS NULL)
);
