import type { Metadata } from 'next';
import { TrashBar, TrashRow } from '@/components/admin/Trash';
import { requireAdminPage } from '@/server/auth/guards';
import { prisma } from '@/server/db';

export const metadata: Metadata = { title: 'Corbeille' };
export const dynamic = 'force-dynamic';

export default async function TrashPage() {
  await requireAdminPage();
  const query = { where: { trashedAt: { not: null } }, orderBy: { trashedAt: 'desc' }, take: 200 } as const;
  const [orders, reservations, creations, customers] = await Promise.all([
    prisma.order.findMany(query),
    prisma.reservation.findMany(query),
    prisma.creationOrder.findMany(query),
    prisma.customer.findMany(query),
  ]);
  const groups = [
    { kind: 'reservation', title: 'Réservations', rows: reservations.map((r) => ({ id: r.id, label: r.reference })) },
    { kind: 'creation', title: 'Créations', rows: creations.map((r) => ({ id: r.id, label: r.reference })) },
    { kind: 'order', title: 'Commandes', rows: orders.map((r) => ({ id: r.id, label: r.reference })) },
    { kind: 'customer', title: 'Clients', rows: customers.map((r) => ({ id: r.id, label: r.fullName })) },
  ] as const;
  return (
    <>
      <h1>Corbeille</h1>
      {groups.map((group) => (
        <section key={group.kind}>
          <h2>{group.title} ({group.rows.length})</h2>
          <TrashBar kind={group.kind} restore />
          <ul>
            {group.rows.map((row) => (
              <li key={row.id}>
                <TrashRow kind={group.kind} id={row.id} restore />
                <span>{row.label}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
