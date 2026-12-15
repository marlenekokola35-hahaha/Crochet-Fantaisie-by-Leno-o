import type { CSSProperties } from 'react';
import { CountUp } from './CountUp';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_STATS } from '@/content/home';
import type { VisibleStats } from '@/lib/home-stats';

const fr = new Intl.NumberFormat('fr-FR');

/** Bandeau juste après le héros : valeur de départ fournie par la marque + ce que compte la base, précédés de « + ». */
export function StatsBand({ stats }: { stats: VisibleStats }) {
  const items: Array<{ key: string; value: string; label: string }> = [];
  if (stats.customers !== null) items.push({ key: 'customers', value: `+${fr.format(stats.customers)}`, label: HOME_STATS.customersLabel });
  if (stats.deliveries !== null) items.push({ key: 'deliveries', value: `+${fr.format(stats.deliveries)}`, label: HOME_STATS.deliveriesLabel });

  return (
    <EditorialSection id="chiffres" title={HOME_STATS.title} tone="light">
      <ul className="ed__stats">
        {items.map((item) => (
          <li key={item.key} className="ed__stat">
            <strong className="ed__stat-value" style={{ '--stat-chars': item.value.length } as CSSProperties}><CountUp value={String(item.value)} /></strong>
            <span className="ed__stat-label">{item.label}</span>
          </li>
        ))}
      </ul>
    </EditorialSection>
  );
}
