import type { Prisma } from '@prisma/client';
import type { RentalAuditAction } from '@/lib/constants/reservation-admin';

// Journal d'audit des gestes sensibles du back-office (CDC §7.2 : annulation, retenue, remboursement, paiement, blocage…).
// Écrit directement dans AdminAuditLog avec un nom d'action propre à la location (préfixes `reservation.`, `block.`, `creation.`).

type AuditClient = Pick<Prisma.TransactionClient, 'adminAuditLog' | 'adminUser'>;

/**
 * Identifiant de l'administratrice connectée, ou null. Vérifié en base avant d'être écrit : `adminUserId` est une clé étrangère, et un
 * identifiant qui ne serait pas celui d'un compte ferait échouer TOUTE action. La garde d'authentification renvoie le compte connecté ;
 * on ne suppose pas sa forme exacte ici.
 */
export function actorIdOf(admin: unknown): string | null {
  if (typeof admin !== 'object' || admin === null) return null;
  const id = (admin as { id?: unknown }).id;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

export async function resolveActor(client: Pick<AuditClient, 'adminUser'>, admin: unknown): Promise<string | null> {
  const id = actorIdOf(admin);
  if (!id) return null;
  const found = await client.adminUser.findUnique({ where: { id }, select: { id: true } });
  return found ? found.id : null;
}

export async function recordAudit(client: Pick<AuditClient, 'adminAuditLog'>, action: RentalAuditAction, adminUserId: string | null, details: Prisma.InputJsonObject): Promise<void> {
  await client.adminAuditLog.create({ data: { action, adminUserId, details } });
}
