import type { Metadata } from 'next';
import Link from 'next/link';
import { DressForm } from '@/components/admin/DressForm';
import { requireAdminPage } from '@/server/auth/guards';
import { listCategories } from '@/server/services/categories.service';

export const metadata: Metadata = { title: 'Nouvelle robe' };
export const dynamic = 'force-dynamic';

export default async function NewDressPage() {
  await requireAdminPage();
  const categories = (await listCategories()).filter((category) => !category.isArchived).map(({ id, name }) => ({ id, name }));

  return (
    <main>
      <Link className="back-link" href="/admin/robes">
        ← Retour aux robes
      </Link>
      <div className="page-head">
        <h1>Nouvelle robe</h1>
      </div>
      <DressForm categories={categories} />
    </main>
  );
}
