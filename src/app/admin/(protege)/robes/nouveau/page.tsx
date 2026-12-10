import type { Metadata } from 'next';
import Link from 'next/link';
import { DressForm } from '@/components/admin/DressForm';
import { requireAdminPage } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Nouvelle robe' };
export const dynamic = 'force-dynamic';

export default async function NewDressPage() {
  await requireAdminPage();

  return (
    <main>
      <Link className="back-link" href="/admin/robes">
        ← Retour aux robes
      </Link>
      <div className="page-head">
        <h1>Nouvelle robe</h1>
      </div>
      <DressForm />
    </main>
  );
}
