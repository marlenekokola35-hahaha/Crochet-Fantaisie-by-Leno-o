// Calculs de la scène « vidéo pilotée par le scroll » (plan maj 8, lot I). Module pur, sans DOM :
// le composant `ScrollVideo` lit la page et appelle ces fonctions, qui sont testées à part.

/** Marge avant la toute dernière image : se placer exactement sur la durée peut afficher du noir. */
const END_GUARD_SECONDS = 0.04;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  // « + 0 » transforme -0 en 0 (une section exactement au haut de l'écran donne -0 / travel).
  return value + 0;
}

/**
 * Progression (0 à 1) d'une section « collante » (`position: sticky`) :
 * `rectTop` = `section.getBoundingClientRect().top`. La scène reste collée pendant
 * (hauteur de la section − hauteur de la fenêtre) pixels ; avant : 0, après : 1.
 */
export function sectionProgress(rectTop: number, sectionHeight: number, viewportHeight: number): number {
  const travel = sectionHeight - viewportHeight;
  if (!(travel > 0)) return 0;
  return clamp01(-rectTop / travel);
}

/** Instant de la vidéo (en secondes) qui correspond à la progression. */
export function timeForProgress(progress: number, duration: number): number {
  if (!(duration > 0)) return 0;
  return clamp01(progress) * Math.max(duration - END_GUARD_SECONDS, 0);
}

/**
 * Un pas d'amortissement : l'image rattrape le défilement sans saccade.
 * `ease` = part de l'écart comblée à chaque image ; sous `snap` secondes d'écart, on se pose sur la cible.
 */
export function smoothTime(current: number, target: number, duration: number, ease = 0.18, snap = 1 / 90): number {
  if (!(duration > 0)) return 0;
  const goal = Math.min(Math.max(target, 0), duration);
  const from = Math.min(Math.max(current, 0), duration);
  const delta = goal - from;
  if (Math.abs(delta) <= snap) return goal;
  return from + delta * ease;
}

/** Indice de la légende active : la dernière dont le départ est atteint (départs rangés par ordre croissant) ; -1 avant la première. */
export function activeBeatIndex(progress: number, starts: readonly number[]): number {
  let index = -1;
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i];
    if (start !== undefined && progress >= start) index = i;
  }
  return index;
}

/** Format de vidéo à charger : 9:16 pour un écran plus haut que large, 16:9 sinon (ou si la version portrait manque). */
export function pickSource(isPortrait: boolean, sources: { portrait?: string; landscape: string }): string {
  return isPortrait && sources.portrait ? sources.portrait : sources.landscape;
}
