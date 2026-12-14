import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_CUSTOM, HOME_PHOTOGRAPHERS } from '@/content/home';
import { PHOTOGRAPHERS } from '@/content/studio-pages';

/** Aperçu de l'espace photographes (CDC §17.2, bloc 5) : textes de /photographes, rien de plus. */
export function PhotographersTeaser() {
  const hourly = PHOTOGRAPHERS.blocks[0];
  return (
    <EditorialSection id="shooting" title={HOME_PHOTOGRAPHERS.title} tag={HOME_PHOTOGRAPHERS.tag} tone="light">
      <p>{PHOTOGRAPHERS.intro}</p>
      {hourly ? <p>{hourly.text}</p> : null}
      <Link className="btn-secondary" href="/photographes">
        {HOME_PHOTOGRAPHERS.cta}
      </Link>
    </EditorialSection>
  );
}

/** Aperçu de la création sur mesure (CDC §17.2, bloc 6) : les deux parcours restent séparés sur /sur-mesure. */
export function CustomTeaser() {
  return (
    <EditorialSection id="sur-mesure-apercu" title={HOME_CUSTOM.title} tag={HOME_CUSTOM.tag} tone="dark">
      <p>{HOME_CUSTOM.text}</p>
      <Link className="btn-secondary" href="/sur-mesure">
        {HOME_CUSTOM.cta}
      </Link>
    </EditorialSection>
  );
}
