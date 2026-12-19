-- Retours des clientes (avis sur le site et le service) : table Feedback, alerte e-mail à Leno'o.
-- PostgreSQL 12+ (Neon) accepte ADD VALUE dans la transaction de la migration, tant que la valeur n'est pas utilisée dans celle-ci.
ALTER TYPE "EmailType" ADD VALUE 'FEEDBACK_ALERT_SELLER';

CREATE TYPE "FeedbackTopic" AS ENUM ('SITE_DESIGN', 'SITE_SPEED', 'DRESSES', 'PRICES', 'RESERVING', 'PAYMENT', 'DELIVERY', 'SERVICE', 'CUSTOM', 'OTHER');
CREATE TYPE "FeedbackStatus" AS ENUM ('NEW', 'SEEN', 'TREATED');

CREATE TABLE "Feedback" (
  "id" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "siteRating" INTEGER NOT NULL,
  "serviceRating" INTEGER,
  "topics" "FeedbackTopic"[],
  "message" TEXT,
  "wantsReply" BOOLEAN NOT NULL DEFAULT false,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "contactPurgedAt" TIMESTAMP(3),
  "publishConsent" BOOLEAN NOT NULL DEFAULT false,
  "firstName" TEXT,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "reservationId" TEXT,
  "customerId" TEXT,
  "status" "FeedbackStatus" NOT NULL DEFAULT 'NEW',
  "treatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Feedback_idempotencyKey_key" ON "Feedback"("idempotencyKey");
CREATE INDEX "Feedback_status_createdAt_idx" ON "Feedback"("status", "createdAt");
CREATE INDEX "Feedback_isPublished_publishConsent_createdAt_idx" ON "Feedback"("isPublished", "publishConsent", "createdAt");
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback"("createdAt");
CREATE INDEX "Feedback_customerId_idx" ON "Feedback"("customerId");
CREATE INDEX "Feedback_reservationId_idx" ON "Feedback"("reservationId");

ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
