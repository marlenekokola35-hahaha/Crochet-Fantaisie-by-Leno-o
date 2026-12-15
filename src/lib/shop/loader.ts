import { INTRO_SEEN_KEY } from '@/lib/shop/motion';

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
