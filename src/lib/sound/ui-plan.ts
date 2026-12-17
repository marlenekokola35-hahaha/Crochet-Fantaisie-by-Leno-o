// Petits sons de l'interface de By Leno'o : description PURE de chaque son (testable sans navigateur). Le lecteur est dans ui-engine.ts.
// Sons synthétisés (aucun fichier, aucun droit) : notes de cristal feutrées, dans le ton glamour de la musique d'ambiance.
// Jamais forts : gain par voix plafonné (MAX_VOICE_GAIN), durée totale sous 0,6 s.

export type UiSoundKind = 'click' | 'open' | 'close' | 'sent';

export interface Voice {
  /** Fréquence de départ, en Hz. */
  freq: number;
  /** Fréquence d'arrivée si la note glisse (retombée de la fermeture). */
  glideTo?: number;
  /** Début, en secondes après le déclenchement. */
  start: number;
  /** Durée jusqu'au silence complet, en secondes. */
  duration: number;
  /** Volume de crête (0 à 1), avant le volume général. */
  gain: number;
  /** Montée en volume, en secondes (courte : pas de clic parasite au départ). */
  attack: number;
  type: OscillatorType;
}

export const MAX_VOICE_GAIN = 0.12;
export const MAX_SOUND_SECONDS = 0.6;

/** Délai minimal entre deux sons du même genre, en millisecondes (un clic en rafale ne devient pas une mitraillette). */
export const MIN_INTERVAL_MS: Record<UiSoundKind, number> = { click: 40, open: 120, close: 120, sent: 400 };

/** Nombre maximal de notes qui sonnent en même temps. */
export const MAX_ACTIVE_VOICES = 10;

const clampVariation = (value: number) => Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));

/**
 * `variation` (de -1 à 1) décale la hauteur de ±2 % : deux clics de suite ne sonnent pas exactement pareil, ce qui fatigue moins l'oreille.
 */
export function planUiSound(kind: UiSoundKind, variation = 0): Voice[] {
  const shift = 1 + clampVariation(variation) * 0.02;
  switch (kind) {
    case 'click': // tintement de cristal bref : une note et son harmonique
      return [
        { freq: 1976 * shift, start: 0, duration: 0.18, gain: 0.05, attack: 0.002, type: 'sine' },
        { freq: 1976 * 2.76 * shift, start: 0, duration: 0.08, gain: 0.014, attack: 0.002, type: 'sine' },
      ];
    case 'open': // deux notes qui montent (mi, la) avec un scintillement
      return [
        { freq: 1318.5 * shift, start: 0, duration: 0.34, gain: 0.05, attack: 0.004, type: 'sine' },
        { freq: 1318.5 * 2 * shift, start: 0, duration: 0.18, gain: 0.012, attack: 0.004, type: 'sine' },
        { freq: 1760 * shift, start: 0.07, duration: 0.4, gain: 0.05, attack: 0.004, type: 'sine' },
        { freq: 3520 * shift, start: 0.1, duration: 0.22, gain: 0.008, attack: 0.004, type: 'sine' },
      ];
    case 'sent': // carillon d'un message bien parti : deux notes de cristal en quinte (mi, si) et un voile brillant
      return [
        { freq: 1318.5 * shift, start: 0, duration: 0.5, gain: 0.05, attack: 0.004, type: 'sine' },
        { freq: 1975.5 * shift, start: 0.09, duration: 0.5, gain: 0.045, attack: 0.004, type: 'sine' },
        { freq: 3951 * shift, start: 0.12, duration: 0.3, gain: 0.008, attack: 0.004, type: 'sine' },
      ];
    case 'close': // une note qui retombe, plus courte et plus douce
      return [{ freq: 880 * shift, glideTo: 660 * shift, start: 0, duration: 0.22, gain: 0.038, attack: 0.004, type: 'sine' }];
  }
}

/** Fin du son le plus long d'un plan, en secondes. */
export const planLength = (voices: Voice[]): number => voices.reduce((end, voice) => Math.max(end, voice.start + voice.duration), 0);
