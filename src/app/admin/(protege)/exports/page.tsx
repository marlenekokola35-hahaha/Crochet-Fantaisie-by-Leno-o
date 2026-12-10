import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ReservationsExportForm } from '@/components/admin/ReservationsExportForm';
import { ADMIN_RESERVATIONS_PATH } from '@/lib/constants/reservation-admin';
import { monthPeriod } from '@/lib/rental/desk/export';
import { requireAdminPage } from '@/server/auth/guards';
import { isStaffOnly } from '@/server/services/rental-access';

export const metadata: Metadata = { title: 'Exporter les réservations' };
export const dynamic = 'force-dynamic';

export default async function ExportsPage() {
  const admin = await requireAdminPage();
  if (isStaffOnly(admin)) redirect('/admin');
  const now = new Date();
  return (
    <main>
      <Link className="back-link" href={ADMIN_RESERVATIONS_PATH}>
        ← Réservations
      </Link>
      <div className="page-head">
        <h1>Exporter les réservations</h1>
      </div>
      <ReservationsExportForm thisMonth={monthPeriod(now, 0)} lastMonth={monthPeriod(now, -1)} />
    </main>
  );
}
