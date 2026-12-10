import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DressForm, type DressFormInitial } from '@/components/admin/DressForm';
import { requireAdminPage } from '@/server/auth/guards';
import { getAdminDress } from '@/server/services/dresses-admin.service';

export const metadata: Metadata = { title: 'Modifier la robe' };
export const dynamic = 'force-dynamic';

export default async function EditDressPage({ params }: { params: { id: string } }) {
  await requireAdminPage();
  const dress = await getAdminDress(params.id);
  if (!dress) notFound();

  const initial: DressFormInitial = {
    ...dress,
    variants: dress.variants.map(({ _count, ...variant }) => ({ ...variant, isUsed: _count.reservationItems > 0 || _count.occupations > 0 })),
  };

  return (
    <main>
      <Link className="back-link" href="/admin/robes">
        ← Retour aux robes
      </Link>
      <div className="page-head">
        <h1>{dress.name}</h1>
      </div>
      <DressForm initial={initial} />
    </main>
  );
}
