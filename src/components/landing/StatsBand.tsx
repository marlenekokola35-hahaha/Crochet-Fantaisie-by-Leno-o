import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_STATS } from '@/content/home';
import type { VisibleStats } from '@/lib/home-stats';

const fr = new Intl.NumberFormat('fr-FR');

/** Bandeau juste après le héros. Un nombre non vérifié n'est jamais affiché : seules la zone de service et les nombres réels le sont. */
export function StatsBand({ stats }: { stats: VisibleStats }) {
  const items: Array<{ key: string; value: string; label: string }> = [];
  if (stats.deliveries !== null) items.push({ key: 'deliveries', value: fr.format(stats.deliveries), label: HOME_STATS.deliveriesLabel });
  if (stats.customers !== null) items.push({ key: 'customers', value: fr.format(stats.customers), label: HOME_STATS.customersLabel });
  for (const zone of HOME_STATS.coverage) items.push({ key: zone.value, value: zone.value, label: zone.label });

  return (
    <EditorialSection id="chiffres" title={HOME_STATS.title} tone="light">
      <ul className="ed__stats">
        {items.map((item) => (
          <li key={item.key} className="ed__stat">
            <strong className="ed__stat-value">{item.value}</strong>
            <span className="ed__stat-label">{item.label}</span>
          </li>
        ))}
      </ul>
    </EditorialSection>
  );
}
