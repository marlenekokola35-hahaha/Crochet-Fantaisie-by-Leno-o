import { ProcessBlock } from './ProcessBlock';

/** Bloc « Comment ça marche ? » de l'accueil (12 déc. 2026) : les deux parcours (achat, location) en diaporama, une étape toutes les 4 s (13 déc. 2026). */
export function HowItWorksBlock({ customHref = null }: { customHref?: string | null }) {
  return <ProcessBlock customHref={customHref} />;
}
