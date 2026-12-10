import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/admin/EmptyState';
import { TodayBlock } from '@/components/admin/TodayBlock';
import { ADMIN_CREATIONS_PATH, ADMIN_PLANNING_PATH, ADMIN_RESERVATIONS_PATH } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { requireAdminPage } from '@/server/auth/guards';
import { getTodayView } from '@/server/services/today.service';

export const metadata: Metadata = { title: 'Aujourd’hui' };
export const dynamic = 'force-dynamic';

const TODAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * Écran « Aujourd'hui » (CDC §7.1, §19.1) : ce qui demande une action de Leno'o, du plus urgent au moins urgent. Pensé pour le téléphone :
 * un bloc par sujet, un toucher ouvre la fiche. Les blocs vides n'apparaissent pas.
 */
export default async function TodayPage() {
  await requireAdminPage(); // chaque page vérifie : un layout ne protège pas ses pages à lui seul
  const now = new Date();
  const today = await getTodayView(now);

  const attention = today.lateReturns.count + today.refunds.count + today.inspections.count;
  const nothing =
    attention + today.requests.count + today.deliveriesToday.count + today.returnsToday.count + today.balances.count + today.deposits.count + today.creations.count === 0;

  return (
    <main>
      <div className="page-head">
        <h1>Aujourd’hui</h1>
        <p className="help-text">{TODAY_LABEL.format(now)}</p>
      </div>

      <div className="stat-grid">
        <div className="stat is-main">
          <strong>{formatFcfa(today.monthRevenue)}</strong>
          <span className="help-text">Chiffre d’affaires du mois, caution non comprise</span>
        </div>
        <Link href={`${ADMIN_RESERVATIONS_PATH}?statut=a-traiter`} className="stat" style={{ textDecoration: 'none', color: 'inherit' }}>
          <strong>{today.requests.count}</strong>
          <span className="help-text">Demande{today.requests.count > 1 ? 's' : ''} à traiter</span>
        </Link>
        <div className="stat">
          <strong>{today.deliveriesToday.count}</strong>
          <span className="help-text">Livraison{today.deliveriesToday.count > 1 ? 's' : ''} aujourd’hui</span>
        </div>
        <div className="stat">
          <strong>{today.returnsToday.count}</strong>
          <span className="help-text">Retour{today.returnsToday.count > 1 ? 's' : ''} aujourd’hui</span>
        </div>
      </div>

      {nothing ? (
        <EmptyState title="Rien à faire pour le moment" description="Aucune demande, livraison, retour ni caution en attente. Les nouvelles demandes apparaîtront ici." action={{ href: ADMIN_PLANNING_PATH, label: 'Voir le calendrier' }} />
      ) : (
        <>
          <TodayBlock title="Retours en retard" hint="La robe est livrée et l’heure de retour est dépassée. Une pénalité de retard s’applique." block={today.lateReturns} atLabel="Retour prévu" urgent />
          <TodayBlock title="Caution à rendre" hint="Le décompte est validé : rends la caution au plus tard 24 h après le retour." block={today.refunds} atLabel="Avant le" urgent />
          <TodayBlock title="Contrôles à faire" hint="La robe est revenue : photos, état et décompte à valider." block={today.inspections} />
          <TodayBlock title="Demandes à traiter" hint="Acompte attendu : les dates sont bloquées jusqu’à l’échéance." block={today.requests} atLabel="Blocage jusqu’au" />
          <TodayBlock title="Livraisons du jour" hint="Vérifie caution, paiement, pièce d’identité, contrat et photos avant de remettre la robe." block={today.deliveriesToday} atLabel="À" />
          <TodayBlock title="Retours du jour" hint="Robes à récupérer aujourd’hui." block={today.returnsToday} atLabel="À" />
          <TodayBlock title="Soldes à recevoir" hint="La location doit être payée à 100 % avant l’essayage." block={today.balances} atLabel="Livraison" />
          <TodayBlock title="Cautions attendues" hint="La caution se reçoit avant la livraison : sans elle, la robe n’est pas remise." block={today.deposits} atLabel="Avant le" />
          <TodayBlock title="Commandes de création en cours" hint="Avance, confection, vidéo, solde, livraison." block={today.creations} kind="creation" atLabel="Promise le" />
        </>
      )}

      <p className="help-text">
        <Link href={ADMIN_RESERVATIONS_PATH}>Toutes les réservations</Link> · <Link href={ADMIN_CREATIONS_PATH}>Commandes de création</Link>
      </p>
    </main>
  );
}
