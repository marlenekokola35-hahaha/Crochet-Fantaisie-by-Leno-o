// Corbeille du back-office : l'élément quitte les listes, rien n'est effacé (paiements et comptabilité conservés).
import { prisma } from '@/server/db';
import { recordAudit } from '@/server/services/audit.service';

export type TrashKind = 'order' | 'reservation' | 'creation' | 'customer';

/** Seuls les dossiers terminés partent à la corbeille : un dossier en cours doit rester visible. */
export async function setTrashed(kind: TrashKind, ids: string[], trashed: boolean, adminUserId: string): Promise<{ done: number; refused: number }> {
  const data = { trashedAt: trashed ? new Date() : null };
  const id = { in: ids };
  const orderDone = { in: ['DELIVERED' as const, 'CANCELLED' as const] };
  const rentalDone = { in: ['CLOSED' as const, 'EXPIRED' as const, 'CANCELLED' as const] };
  const creationDone = { in: ['CLOSED' as const, 'CANCELLED' as const] };
  const result =
    kind === 'order' ? await prisma.order.updateMany({ where: { id, ...(trashed ? { deliveryStatus: orderDone } : {}) }, data })
    : kind === 'reservation' ? await prisma.reservation.updateMany({ where: { id, ...(trashed ? { status: rentalDone } : {}) }, data })
    : kind === 'creation' ? await prisma.creationOrder.updateMany({ where: { id, ...(trashed ? { status: creationDone } : {}) }, data })
    : await prisma.customer.updateMany({
        where: { id, ...(trashed ? { orders: { none: { NOT: { deliveryStatus: orderDone } } }, reservations: { none: { NOT: { status: rentalDone } } }, creationOrders: { none: { NOT: { status: creationDone } } } } : {}) },
        data,
      });
  await recordAudit({ action: trashed ? 'TRASHED' : 'RESTORED', adminUserId, details: { deleted: result.count } });
  return { done: result.count, refused: ids.length - result.count };
}

/** Suppression définitive, seulement pour ce qui est DÉJÀ dans la corbeille. Articles, paiements et historiques partent avec le dossier. */
export async function purgeTrashed(kind: TrashKind, ids: string[], adminUserId: string): Promise<{ done: number; refused: number }> {
  const where = { id: { in: ids }, trashedAt: { not: null } };
  let done = 0;
  if (kind === 'order') done = (await prisma.order.deleteMany({ where })).count;
  else if (kind === 'creation') done = (await prisma.creationOrder.deleteMany({ where })).count;
  else if (kind === 'customer') {
    // Une cliente qui a encore des dossiers (même dans la corbeille) est gardée.
    done = (await prisma.customer.deleteMany({ where: { ...where, orders: { none: {} }, reservations: { none: {} }, creationOrders: { none: {} } } })).count;
  } else {
    const [, removed] = await prisma.$transaction([
      // Les dates bloquées d'abord : sinon elles resteraient occupées sans réservation.
      prisma.occupation.deleteMany({ where: { reservationItem: { reservation: where } } }),
      prisma.reservation.deleteMany({ where }),
    ]);
    done = removed.count;
  }
  await recordAudit({ action: 'PURGED', adminUserId, details: { deleted: done } });
  return { done, refused: ids.length - done };
}
