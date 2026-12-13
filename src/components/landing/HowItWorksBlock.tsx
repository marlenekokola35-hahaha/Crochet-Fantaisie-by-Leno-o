import { ProcessBlock } from './ProcessBlock';

/** Bloc « Comment ça marche ? » de l'accueil (12 déc. 2026) : remplace la grille des huit étapes par les deux parcours animés (achat, location). */
export function HowItWorksBlock({ customHref = null }: { customHref?: string | null }) {
  return <ProcessBlock customHref={customHref} />;
}
