// Logo de l'en-tête qui rejoint le pied de page (12 déc. 2026). Fonctions pures : le composant FooterLogoDock mesure la page et applique le résultat.
//
// Principe : un seul logo. Dès que le pied de page commence à entrer dans l'écran (p = 0), le logo de l'en-tête quitte sa place et glisse vers
// l'emplacement du logo du pied de page (à gauche) ; quand cet emplacement atteint le milieu de l'écran, ou que la page est au bout (p = 1),
// le logo EST celui du pied de page : il en suit la position exacte jusqu'en bas. Le mouvement est lié au défilement (celui que Lenis lisse),
// donc réversible : en remontant, le logo retourne dans l'en-tête.

/** Hauteur de l'écran (en fraction) à laquelle l'emplacement du logo du pied de page doit être arrivé pour que le logo soit posé. */
export const LANDING_VIEWPORT_RATIO = 0.55;

/** Progression à partir de laquelle les liens de l'en-tête commencent à s'effacer, et largeur de cet effacement. */
export const LINKS_FADE_FROM = 0.1;
export const LINKS_FADE_SPAN = 0.4;

export interface DockMeasure {
  viewportHeight: number;
  /** Haut du pied de page, mesuré depuis le haut de la page (défilement compris). */
  footerTop: number;
  /** Centre vertical de l'emplacement du logo du pied de page, mesuré depuis le haut de la page. */
  logoCenter: number;
  /** Défilement maximal de la page (hauteur du document moins celle de l'écran). */
  maxScroll: number;
}

export interface DockRange {
  start: number;
  end: number;
}

export interface Box {
  /** Centre, en pixels de l'écran. */
  cx: number;
  cy: number;
  /** Largeur. */
  width: number;
}

export interface DockTransform {
  x: number;
  y: number;
  scale: number;
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** Intervalle de défilement pendant lequel le logo voyage. Début : le pied de page touche le bas de l'écran. Fin : l'emplacement du logo est à mi-écran, ou le bas de la page. */
export function dockRange(measure: DockMeasure): DockRange {
  const start = measure.footerTop - measure.viewportHeight;
  const landing = measure.logoCenter - measure.viewportHeight * LANDING_VIEWPORT_RATIO;
  const end = Math.min(measure.maxScroll, landing);
  return { start, end: Math.max(end, start + 1) };
}

/** 0 = logo dans l'en-tête, 1 = logo posé dans le pied de page. */
export function dockProgress(scroll: number, range: DockRange): number {
  return clamp01((scroll - range.start) / (range.end - range.start));
}

/** Adoucit départ et arrivée. */
export const easeDock = (progress: number): number => {
  const p = clamp01(progress);
  return p * p * (3 - 2 * p);
};

/** « Réduire les animations » : pas de trajet, le logo passe d'un coup de l'en-tête au pied de page à mi-parcours. */
export const snapProgress = (progress: number): number => (progress >= 0.5 ? 1 : 0);

/** Déplacement à appliquer au logo de l'en-tête (au repos : centre `from`) pour qu'il soit sur `to` quand `eased` vaut 1. */
export function dockTransform(eased: number, from: Box, to: Box): DockTransform {
  const e = clamp01(eased);
  const ratio = from.width > 0 ? to.width / from.width : 1;
  return { x: (to.cx - from.cx) * e, y: (to.cy - from.cy) * e, scale: 1 + (ratio - 1) * e };
}

/** 0 = liens visibles, 1 = effacés. Ils ont disparu avant que le logo n'arrive. */
export const linksFade = (progress: number): number => clamp01((progress - LINKS_FADE_FROM) / LINKS_FADE_SPAN);

export const transformCss = (t: DockTransform): string => `translate3d(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px, 0) scale(${t.scale.toFixed(4)})`;
