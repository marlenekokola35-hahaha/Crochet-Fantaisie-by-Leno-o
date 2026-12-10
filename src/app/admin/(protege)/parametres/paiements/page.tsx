import type { Metadata } from 'next';
import Link from 'next/link';
import { PaymentNumbersForm } from '@/components/admin/PaymentNumbersForm';
import { requireAdminPage } from '@/server/auth/guards';
import { getPaymentNumbers } from '@/server/services/payment-numbers.service';

export const metadata: Metadata = { title: 'Numéros de paiement' };
export const dynamic = 'force-dynamic';

export default async function PaymentNumbersPage() {
  await requireAdminPage();
  const initial = await getPaymentNumbers();
  return (
    <main>
      <Link className="back-link" href="/admin/parametres">
        ← Paramètres
      </Link>
      <div className="page-head">
        <h1>Numéros de paiement</h1>
      </div>
      <PaymentNumbersForm initial={initial} />
    </main>
  );
}
