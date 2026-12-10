import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RentalSettingsForm } from '@/components/admin/RentalSettingsForm';
import { requireAdminPage } from '@/server/auth/guards';
import { isStaffOnly } from '@/server/services/rental-access';
import { getRentalSettings } from '@/server/services/rental-settings.service';

export const metadata: Metadata = { title: 'Réglages de la location' };
export const dynamic = 'force-dynamic';

export default async function RentalSettingsPage() {
  const admin = await requireAdminPage();
  if (isStaffOnly(admin)) redirect('/admin');
  const initial = await getRentalSettings();
  return (
    <main>
      <div className="page-head">
        <h1>Réglages de la location</h1>
      </div>
      <RentalSettingsForm initial={initial} />
    </main>
  );
}
