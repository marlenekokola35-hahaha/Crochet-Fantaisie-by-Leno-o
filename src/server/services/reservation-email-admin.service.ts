import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { recordAudit } from '@/server/services/audit.service';
import { requeueEmail, sendReservationEmailsNow } from '@/server/services/notifications.service';

// Bouton « Renvoyer » des e-mails de la fiche réservation (lot C), sur le modèle de `resendOrderEmail` (commandes).

/** Relance un e-mail abandonné DE CETTE réservation, puis tente l'envoi tout de suite (ce qui échoue attend la tâche quotidienne). */
export async function resendReservationEmail(input: { reservationId: string; emailId: string; admin: { id: string } }): Promise<{ queued: true }> {
  const email = await prisma.emailNotification.findFirst({
    where: { id: input.emailId, reservationId: input.reservationId },
    select: { id: true, type: true, status: true, reservation: { select: { reference: true } } },
  });
  if (!email?.reservation) throw new HttpError(404, 'NOT_FOUND', 'Cet e-mail est introuvable.');
  if (email.status !== 'FAILED') throw new HttpError(409, 'CONFLICT', 'Cet e-mail n’est pas en échec : il n’y a rien à renvoyer.');
  if (!(await requeueEmail(email.id))) throw new HttpError(409, 'CONFLICT', 'Cet e-mail vient d’être relancé ailleurs. Recharge la page pour voir son état.', { retryable: true });
  await recordAudit({ action: 'EMAIL_REQUEUED', adminUserId: input.admin.id, details: { reference: email.reservation.reference, type: email.type } });
  await sendReservationEmailsNow(email.reservation.reference);
  return { queued: true };
}
