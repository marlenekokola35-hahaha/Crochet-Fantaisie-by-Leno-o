import { toShowcaseItems } from '@/lib/shop/showcase';
import { listPublicDresses } from '@/server/services/rental-catalog.queries';
import { WebglShowcase } from './WebglShowcase';

interface DressShowcaseProps {
  /** Titre du bloc et nom du carrousel pour les lecteurs d'écran. */
  title: string;
  lead?: string;
}

/** Les robes publiées en carrousel WebGL, chacune menant à sa fiche. Sans robe publiée, ou réservation fermée : rien n'est affiché (pas même le titre). */
export async function DressShowcase({ title, lead }: DressShowcaseProps) {
  const items = toShowcaseItems(await listPublicDresses());
  if (items.length === 0) return null;
  return (
    <div className="cf-showcase-block">
      <h3>{title}</h3>
      {lead ? <p>{lead}</p> : null}
      <WebglShowcase items={items} label={title} />
    </div>
  );
}
