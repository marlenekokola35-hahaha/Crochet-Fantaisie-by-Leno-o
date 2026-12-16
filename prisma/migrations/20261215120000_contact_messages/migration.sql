-- Messages des clientes : enregistrés en base avant l'alerte e-mail (onglet « Messages » de l'admin).
-- PostgreSQL 12+ (Neon) accepte ADD VALUE dans la transaction de la migration, tant que la valeur n'est pas utilisée dans celle-ci.
ALTER TYPE "EmailType" ADD VALUE 'CONTACT_MESSAGE_SELLER';

CREATE TYPE "ContactMessageSource" AS ENUM ('CONTACT_FORM', 'WHATSAPP_BUTTON', 'CART');
CREATE TYPE "ContactMessageStatus" AS ENUM ('NEW', 'READ', 'DONE');

CREATE TABLE "ContactMessage" (
  "id" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "source" "ContactMessageSource" NOT NULL DEFAULT 'CONTACT_FORM',
  "topic" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "replyChannel" TEXT NOT NULL,
  "phoneE164" TEXT,
  "email" TEXT,
  "orderReference" TEXT,
  "message" TEXT NOT NULL,
  "pagePath" TEXT,
  "context" JSONB,
  "status" "ContactMessageStatus" NOT NULL DEFAULT 'NEW',
  "readAt" TIMESTAMP(3),
  "doneAt" TIMESTAMP(3),
  "internalNote" TEXT,
  "contactPurgedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ContactMessage_idempotencyKey_key" ON "ContactMessage"("idempotencyKey");
CREATE INDEX "ContactMessage_status_createdAt_idx" ON "ContactMessage"("status", "createdAt");
CREATE INDEX "ContactMessage_createdAt_idx" ON "ContactMessage"("createdAt");
