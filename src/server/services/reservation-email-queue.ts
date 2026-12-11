import type { Prisma } from '@prisma/client';
import { emailRows, type QueuedReservationEmail } from '@/lib/rental/reservation-emails';

// Mise en file des e-mails de la location (lot C), DANS la transaction de l'action qui les déclenche : la ligne existe si et seulement si
// l'action a réussi. L'envoi vient après (envoi immédiat juste après l'action, puis reprises de la tâche quotidienne).
// `skipDuplicates` (ON CONFLICT DO NOTHING sur `dedupeKey`) : un doublon n'interrompt JAMAIS la transaction (sous PostgreSQL, une
// violation d'unicité dans une transaction l'annulerait tout entière, réservation comprise).

type QueueClient = Pick<Prisma.TransactionClient, 'emailNotification'>;

/** Crée les lignes qui ont un destinataire ; renvoie le nombre de lignes réellement créées (les doublons sont ignorés). */
export async function queueReservationEmails(client: QueueClient, emails: readonly QueuedReservationEmail[], now: Date): Promise<number> {
  const data = emailRows(emails, now);
  if (data.length === 0) return 0;
  const result = await client.emailNotification.createMany({ data, skipDuplicates: true });
  return result.count;
}
