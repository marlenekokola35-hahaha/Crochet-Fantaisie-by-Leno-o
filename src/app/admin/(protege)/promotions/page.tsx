import type { Metadata } from 'next';
import { PromotionForm } from '@/components/admin/PromotionForm';
import { requireAdminPage } from '@/server/auth/guards';
import { getPromotion } from '@/server/services/promotion.service';

export const metadata: Metadata = { title: 'Promotions' };
export const dynamic = 'force-dynamic';

export default async function PromotionsPage() {
  const admin = await requireAdminPage();
  return (
    <main>
      <div className="page-head">
        <h1>Promotions</h1>
      </div>
      {admin.role === 'OWNER' ? <PromotionForm initial={await getPromotion()} /> : <p>Cette page est réservée au compte propriétaire.</p>}
    </main>
  );
}
