import { HOME_PROCESS } from '@/content/home';

/** Libellé du bouton secondaire « DÉCOUVRIR notre PROCESSUS » (réf. VERO : capitales, mot du milieu en italique ; sans flèche depuis le 14 déc. 2026). Partagé par le bloc Processus et l'appel avant le contact. */
export function ProcessLinkLabel() {
  const { verb, middle, noun } = HOME_PROCESS.cta;
  return (
    <>
      <span>{verb}</span> <em>{middle}</em> <span>{noun}</span>
    </>
  );
}
