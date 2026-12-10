import { prisma } from '@/server/db';
import { logInfo } from '@/server/logger';
import { recordAudit } from '@/server/services/rental-audit';
import { releaseExpiredHolds } from '@/server/services/reservations.service';

// Expiration automatique des demandes non payées (CDC RM-13, RM-57 mécanisme 3, étape 7). Une demande qui n'a pas reçu son acompte avant
// `holdUntil` passe en « Expirée » et libère ses dates. Deux mécanismes le font déjà à la volée (affichage et création d'une demande) ; cette tâche
// planifiée est le FILET : elle met les statuts à jour même si personne ne consulte la robe, pour que les listes et l'écran « Aujourd'hui »
// ne montrent pas des demandes périmées. Elle exécute la MÊME fonction `releaseExpiredHolds`, sans filtre de robe.

export interface HoldExpiryResult {
  /** Demandes périmées trouvées avant l'exécution. */
  found: number;
  /** Demandes périmées encore présentes après (0 en temps normal). */
  remaining: number;
  /** Demandes passées en « Expirée » par cette exécution. */
  released: number;
  ranAt: string;
}

export async function expireStaleHolds(now: Date = new Date()): Promise<HoldExpiryResult> {
  const result = await prisma.$transaction(
    async (tx) => {
      // Une demande confirmée a son `holdUntil` vidé (RM-61) : seules les demandes encore « Demandée » et périmées sont concernées.
      const where = { status: 'REQUESTED' as const, holdUntil: { lte: now } }; // même condition que `releaseExpiredHolds`
      const found = await tx.reservation.count({ where });
      if (found === 0) return { found: 0, remaining: 0, released: 0, ranAt: now.toISOString() };
      // La fonction renvoie le nombre de demandes qu'elle a fait passer en « Expirée » : c'est le chiffre qui fait foi.
      const released = await releaseExpiredHolds(tx, now);
      const remaining = await tx.reservation.count({ where });
      if (released > 0) await recordAudit(tx, 'hold.expire', null, { released });
      return { found, remaining, released, ranAt: now.toISOString() };
    },
    { maxWait: 5_000, timeout: 30_000 },
  );
  if (result.found > 0) logInfo('reservations.holds.expired', { found: result.found, released: result.released, remaining: result.remaining });
  return result;
}
