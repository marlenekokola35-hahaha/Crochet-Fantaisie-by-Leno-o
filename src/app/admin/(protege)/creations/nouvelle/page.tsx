import type { Metadata } from 'next';
import Link from 'next/link';
import { CreationForm } from '@/components/admin/CreationForm';
import { ADMIN_CREATIONS_PATH } from '@/lib/constants/reservation-admin';
import { requireAdminPage } from '@/server/auth/guards';
import { getCreationAdvancePercent } from '@/server/services/creations.service';

export const metadata: Metadata = { title: 'Nouvelle commande de création' };
export const dynamic = 'force-dynamic';

export default async function NewCreationPage() {
  await requireAdminPage();
  const advancePercent = await getCreationAdvancePercent();
  return (
    <main>
      <Link className="back-link" href={ADMIN_CREATIONS_PATH}>
        ← Créations
      </Link>
      <div className="page-head">
        <h1>Nouvelle commande</h1>
      </div>
      <CreationForm advancePercent={advancePercent} />
    </main>
  );
}
