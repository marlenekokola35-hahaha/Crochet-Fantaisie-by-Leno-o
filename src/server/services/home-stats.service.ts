import { prisma } from '@/server/db';
import type { StatsCounts } from '@/lib/home-stats';

/**
 * Livraisons effectuées = réservations dont la robe a été remise à la cliente (`pickedUpAt` renseigné) ;
 * clientes = clientes distinctes de ces réservations. Annulées et expirées n'y entrent jamais.
 * Sans base (build CI) ou en cas d'erreur : zéro, donc le bandeau n'affiche que ce qui est vérifiable.
 */
export async function getHomeStatsCounts(): Promise<StatsCounts> {
  if (process.env.SKIP_DB_AT_BUILD === '1') return { deliveries: 0, customers: 0 };
  try {
    const where = { pickedUpAt: { not: null }, status: { notIn: ['CANCELLED', 'EXPIRED'] as Array<'CANCELLED' | 'EXPIRED'> } };
    const [deliveries, customers] = await Promise.all([
      prisma.reservation.count({ where }),
      prisma.reservation.findMany({ where, distinct: ['customerId'], select: { customerId: true } }),
    ]);
    return { deliveries, customers: customers.length };
  } catch {
    return { deliveries: 0, customers: 0 };
  }
}
