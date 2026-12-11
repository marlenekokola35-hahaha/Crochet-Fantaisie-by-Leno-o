import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { howItWorksGlance } from '@/content/how-it-works';
import type { SiteRules } from '@/content/site-rules';
import { StepGrid } from './StepGrid';

/** Bloc « Comment fonctionne la location ? » de l'accueil : titre éditorial « Étapes », grille des huit étapes, lien vers le détail. */
export function HowItWorksBlock({ rules }: { rules: SiteRules }) {
  return (
    <EditorialSection id="etapes" title="Étapes" tag="(La location)" tone="light">
      <StepGrid steps={howItWorksGlance(rules)} />
      <Link className="ed__link" href="/comment-ca-marche" data-track="steps_link">
        Voir le détail des règles
      </Link>
    </EditorialSection>
  );
}
