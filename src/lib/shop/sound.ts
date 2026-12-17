// Préférence de son du visiteur, partagée entre le bouton « Activer le son » (musique d'ambiance, SoundToggle) et les petits sons de
// l'interface (boutons, accordéons : UiSounds). Un seul réglage pour les deux : « Couper le son » coupe tout.

/** Mémoire du choix du visiteur dans le navigateur : « on » ou « off ». Listée sur la page /cookies. */
export const SOUND_STORAGE_KEY = 'cf-sound';

/** Évènement envoyé sur `window` quand le visiteur change son choix : `detail.on` vaut vrai (son activé) ou faux (son coupé). */
export const SOUND_CHANGE_EVENT = 'cf-sound-change';

export interface SoundChangeDetail {
  on: boolean;
}

/** Choix mémorisé : vrai seulement si le visiteur avait activé le son. Faux sans navigateur ou si le stockage est bloqué (navigation privée). */
export function readSoundWanted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function announceSoundChange(on: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<SoundChangeDetail>(SOUND_CHANGE_EVENT, { detail: { on } }));
}

/**
 * Éléments qui jouent le petit son de bouton au clic : tous les boutons du site, y compris ceux dont c'est la forme (liens « pilule »).
 * `summary` n'y est pas : un accordéon a son propre son d'ouverture et de fermeture.
 */
export const UI_SOUND_BUTTON_SELECTOR = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"], a[class*="btn"], a[class*="button"]';

/** Éléments qui ne jouent jamais de son de bouton : désactivés, ou marqués `data-no-ui-sound` (bouton du son lui-même). */
export const UI_SOUND_MUTED_SELECTOR = ':disabled, [aria-disabled="true"], [data-no-ui-sound], [data-no-ui-sound] *';

/** Évènement pour demander un petit son depuis un composant (`detail.kind`) : il ne sonne que si le visiteur a activé le son (voir UiSounds). */
export const UI_SOUND_EVENT = 'cf-ui-sound';

export function requestUiSound(kind: 'click' | 'open' | 'close' | 'sent'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(UI_SOUND_EVENT, { detail: { kind } }));
}
