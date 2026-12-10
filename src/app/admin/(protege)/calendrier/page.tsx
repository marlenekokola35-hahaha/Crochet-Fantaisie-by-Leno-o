import type { Metadata } from 'next';
import Link from 'next/link';
import { BlockForm } from '@/components/admin/BlockForm';
import { PlanningGrid } from '@/components/admin/PlanningGrid';
import { ADMIN_PLANNING_PATH } from '@/lib/constants/reservation-admin';
import { parseMonth } from '@/lib/rental/desk/planning';
import { requireAdminPage } from '@/server/auth/guards';
import { getPlanningView } from '@/server/services/blocks.service';

export const metadata: Metadata = { title: 'Calendrier' };
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: { mois?: string | string[] };
}

export default async function PlanningPage({ searchParams }: Props) {
  await requireAdminPage();
  const now = new Date();
  const requested = parseMonth(typeof searchParams.mois === 'string' ? searchParams.mois : undefined);
  const { year, monthIndex } = requested ?? { year: now.getUTCFullYear(), monthIndex: now.getUTCMonth() };
  const planning = await getPlanningView(year, monthIndex, now);

  return (
    <main>
      <div className="page-head">
        <h1>Calendrier</h1>
        <p className="help-text">{planning.label}</p>
      </div>
      <nav className="pagination" aria-label="Changer de mois">
        <Link className="btn btn-quiet btn-small" href={`${ADMIN_PLANNING_PATH}?mois=${planning.previous}`}>
          Mois précédent
        </Link>
        <Link className="btn btn-quiet btn-small" href={ADMIN_PLANNING_PATH}>
          Ce mois-ci
        </Link>
        <Link className="btn btn-quiet btn-small" href={`${ADMIN_PLANNING_PATH}?mois=${planning.next}`}>
          Mois suivant
        </Link>
      </nav>
      <PlanningGrid planning={planning} />
      <BlockForm variants={planning.variants} />
    </main>
  );
}
