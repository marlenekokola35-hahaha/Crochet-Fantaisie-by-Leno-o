import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DressForm, type DressFormInitial } from '@/components/admin/DressForm';
import { VideoManager } from '@/components/admin/VideoManager';
import { requireAdminPage } from '@/server/auth/guards';
import { listCategories } from '@/server/services/categories.service';
import { getAdminDress } from '@/server/services/dresses-admin.service';
import { listAdminVideos } from '@/server/services/videos.service';

export const metadata: Metadata = { title: 'Modifier la robe' };
export const dynamic = 'force-dynamic';

export default async function EditDressPage({ params }: { params: { id: string } }) {
  await requireAdminPage();
  const dress = await getAdminDress(params.id);
  if (!dress) notFound();

  const categories = (await listCategories()).filter((category) => !category.isArchived).map(({ id, name }) => ({ id, name }));
  const videos = await listAdminVideos({ slot: 'DRESS', productId: dress.id });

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
      <DressForm initial={initial} categories={categories} />
      <section className="card stack" aria-labelledby="dress-videos-title">
        <h2 id="dress-videos-title">Vidéos de cette robe</h2>
        <p className="help-text">« La robe portée » : un fichier de votre téléphone ou un lien TikTok, YouTube ou Instagram, affiché sur la fiche de la robe. Pour changer de vidéo, ajoutez la nouvelle puis retirez l’ancienne.</p>
        <VideoManager videos={videos} slots={['DRESS']} fixedProductId={dress.id} defaultTitle={`${dress.name} portée`} />
      </section>
    </main>
  );
}
