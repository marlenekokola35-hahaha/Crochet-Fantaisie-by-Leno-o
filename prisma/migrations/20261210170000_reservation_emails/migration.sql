-- Lot C : e-mails automatiques de la location (types d'e-mail et rattachement à la réservation).
-- PostgreSQL 12+ (Neon) accepte ADD VALUE dans la transaction de la migration, tant que les valeurs ne sont pas utilisées dans celle-ci.
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_NEW_SELLER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_DOWN_PAYMENT_SELLER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_PAYMENT_REVIEW_SELLER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_RECEIVED_CUSTOMER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_CONFIRMED_CUSTOMER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_DELIVERY_EVE_CUSTOMER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_RETURN_REMINDER_CUSTOMER';
ALTER TYPE "EmailType" ADD VALUE 'RESERVATION_THANKS_CUSTOMER';

-- Rattachement à la réservation : les e-mails disparaissent avec elle.
ALTER TABLE "EmailNotification" ADD COLUMN "reservationId" TEXT;
CREATE INDEX "EmailNotification_reservationId_idx" ON "EmailNotification"("reservationId");
ALTER TABLE "EmailNotification" ADD CONSTRAINT "EmailNotification_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
