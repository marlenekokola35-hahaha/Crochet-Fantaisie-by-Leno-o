import { INTRO_SEEN_KEY, prefersReducedMotion } from '@/lib/shop/motion';

// Loader de la première visite (loadoor.html) : logique pure, testée sans navigateur.

/** Réglages de l'animation d'entrée (secondes). Le fichier d'origine durait ~3,7 s ; avec les photos, ~3,7 s au total pour laisser voir chaque modèle. */
export const LOADER_TIMING = {
  cardDuration: 0.9,
  cardStagger: 0.3,
  /** Les lettres démarrent avant la fin des cartes (« -=0.8 » dans le fichier d'origine). */
  charOverlap: 0.8,
  charDuration: 0.8,
  charStagger: 0.03,
  hold: 0.3,
  exitDuration: 0.8,
} as const;

/** Inclinaison de départ de chaque carte (degrés), reprise du fichier d'origine. */
export const LOADER_ROTATIONS = [7.5, -2.5, -10, 12.5, -5, 5] as const;

/** Photos des cartes (600 × 800, WebP), de la plus basse à la plus haute. Entre une carte or (dessous) et la carte du logo (dessus). */
export const LOADER_PHOTOS = ['/loader/modele-1.webp', '/loader/modele-2.webp', '/loader/modele-3.webp'] as const;

/** Événement lancé par le loader quand il commence à quitter l'écran : la transition d'ouverture (PageTransition) se retire à ce moment-là. */
export const LOADER_EXIT_EVENT = 'cf:loader-exit';

/** Événement lancé quand le loader a fini et disparu de l'écran : le son d'ambiance attend ce signal pour démarrer (19 déc. 2026). */
export const LOADER_DONE_EVENT = 'cf:loader-done';

/** Filet de sécurité : si le signal n'arrive jamais (animation bloquée), on ne bloque pas le son plus longtemps. Le loader se retire seul au bout de 8 s (CSS de secours). */
export const LOADER_WAIT_LIMIT_MS = 9000;

/** Découpe un nom en mots puis en lettres : un mot ne se coupe jamais au milieu quand le titre passe à la ligne. */
export function splitTitle(title: string): string[][] {
  return title
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => Array.from(word));
}

/** Script en ligne posé AVANT le loader : une visiteuse qui l'a déjà vu dans cette session ne le revoit pas, sans clignotement. */
export function skipScript(key: string = INTRO_SEEN_KEY): string {
  const safeKey = JSON.stringify(key);
  return `try{if(window.sessionStorage.getItem(${safeKey}))document.documentElement.classList.add('cf-loader-skip')}catch(e){}`;
}

export function hasSeenIntro(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(INTRO_SEEN_KEY) != null;
  } catch {
    return false;
  }
}

export function markIntroSeen(storage: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* stockage indisponible : le loader pourra se rejouer, sans conséquence */
  }
}

/**
 * Le loader va-t-il jouer, ou joue-t-il encore ? Faux dans trois cas : la visiteuse l'a déjà vu dans cette session (le script en ligne a posé
 * `cf-loader-skip`), « Réduire les animations » est demandé, ou il est déjà terminé (la clé de session est posée à sa fin).
 */
export function isLoaderPending(state: { skipClass: boolean; seen: boolean; reducedMotion: boolean }): boolean {
  return !state.skipClass && !state.seen && !state.reducedMotion;
}

/** Ce que `whenLoaderDone` demande au navigateur : isolé pour être testé sans navigateur. */
export interface LoaderWatcher {
  isPending(): boolean;
  /** Écoute le signal de fin ; renvoie la fonction qui retire l'écoute. */
  listen(handler: () => void): () => void;
  /** Minuteur de secours ; renvoie la fonction qui l'annule. */
  later(handler: () => void, ms: number): () => void;
}

export function browserLoaderWatcher(): LoaderWatcher {
  return {
    isPending: () => {
      if (typeof window === 'undefined') return false;
      let seen = false;
      try {
        seen = hasSeenIntro(window.sessionStorage);
      } catch {
        seen = false;
      }
      return isLoaderPending({ skipClass: document.documentElement.classList.contains('cf-loader-skip'), seen, reducedMotion: prefersReducedMotion() });
    },
    listen: (handler) => {
      window.addEventListener(LOADER_DONE_EVENT, handler);
      return () => window.removeEventListener(LOADER_DONE_EVENT, handler);
    },
    later: (handler, ms) => {
      const timer = window.setTimeout(handler, ms);
      return () => window.clearTimeout(timer);
    },
  };
}

/**
 * Appelle `callback` une seule fois, quand le loader est terminé : tout de suite s'il ne joue pas (visite suivante de la session, animations réduites),
 * sinon au signal `cf:loader-done`, ou au plus tard après `LOADER_WAIT_LIMIT_MS`. Renvoie la fonction qui annule l'attente.
 */
export function whenLoaderDone(callback: () => void, watcher: LoaderWatcher = browserLoaderWatcher()): () => void {
  if (!watcher.isPending()) {
    callback();
    return () => undefined;
  }
  let finished = false;
  const stops: Array<() => void> = [];
  const stop = () => stops.splice(0).forEach((fn) => fn());
  const run = () => {
    if (finished) return;
    finished = true;
    stop();
    callback();
  };
  stops.push(watcher.listen(run), watcher.later(run, LOADER_WAIT_LIMIT_MS));
  return () => {
    finished = true;
    stop();
  };
}
