import { HOME_PROCESS } from '@/content/home';

/** Libellé du bouton secondaire « Découvrir notre processus » : texte simple, comme les autres boutons secondaires (capitales, même graisse, aucune italique, aucune flèche). Partagé par le bloc Processus et l'appel avant le contact. */
export function ProcessLinkLabel() {
  const { verb, middle, noun } = HOME_PROCESS.cta;
  return <>{`${verb} ${middle} ${noun}`}</>;
}
