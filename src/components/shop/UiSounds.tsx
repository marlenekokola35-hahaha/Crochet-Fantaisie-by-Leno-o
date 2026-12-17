'use client';

import { useEffect } from 'react';
import { SOUND_CHANGE_EVENT, UI_SOUND_BUTTON_SELECTOR, UI_SOUND_EVENT, UI_SOUND_MUTED_SELECTOR, readSoundWanted, type SoundChangeDetail } from '@/lib/shop/sound';
import { playUiSound } from '@/lib/sound/ui-engine';
import type { UiSoundKind } from '@/lib/sound/ui-plan';

/** Un accordéon qui change d'état plus d'1,5 s après le dernier geste du visiteur (ouverture au chargement, par exemple) reste silencieux. */
const RECENT_INPUT_MS = 1500;

/**
 * Petits sons de l'interface, quand le visiteur a activé le son (le même bouton que la musique d'ambiance : « Couper le son » coupe tout) :
 *  - un tintement de cristal sur TOUS les boutons (clic, toucher ou clavier) ;
 *  - une petite phrase qui monte à l'ouverture d'un accordéon, une note qui retombe à sa fermeture : au clic comme au survol de la souris
 *    (voir HoverAccordions) ;
 *  - un accord de bienvenue quand le visiteur active le son (la musique, elle, monte en 2,4 s) ;
 *  - un carillon quand un message part vers Leno'o (la feuille « Écrire à Leno'o » le demande avec `requestUiSound('sent')`).
 * Silence par défaut. Les clics sont écoutés d'un seul endroit (délégation) : aucun bouton à modifier, les nouveaux boutons sont couverts d'office.
 */
export function UiSounds() {
  useEffect(() => {
    let enabled = readSoundWanted();
    let lastInput = 0;
    const play = (kind: UiSoundKind) => {
      if (enabled) playUiSound(kind);
    };

    const onChange = (event: Event) => {
      enabled = (event as CustomEvent<SoundChangeDetail>).detail?.on === true;
      if (enabled) playUiSound('open'); // dans le clic du visiteur : le contexte audio peut démarrer
    };
    const onRequest = (event: Event) => {
      const kind = (event as CustomEvent<{ kind?: UiSoundKind }>).detail?.kind;
      if (kind === 'click' || kind === 'open' || kind === 'close' || kind === 'sent') play(kind);
    };
    const onClick = (event: MouseEvent) => {
      if (!enabled || !(event.target instanceof Element)) return;
      const button = event.target.closest(UI_SOUND_BUTTON_SELECTOR);
      if (!button || button.matches(UI_SOUND_MUTED_SELECTOR)) return;
      play('click');
    };
    const onToggle = (event: Event) => {
      if (!enabled || !(event.target instanceof HTMLDetailsElement)) return;
      if (performance.now() - lastInput > RECENT_INPUT_MS) return;
      play(event.target.open ? 'open' : 'close');
    };
    const noteInput = () => {
      lastInput = performance.now();
    };

    window.addEventListener(SOUND_CHANGE_EVENT, onChange);
    window.addEventListener(UI_SOUND_EVENT, onRequest);
    document.addEventListener('click', onClick, true);
    document.addEventListener('toggle', onToggle, true); // `toggle` ne remonte pas : écoute en capture
    for (const name of ['pointermove', 'pointerdown', 'keydown', 'touchstart'] as const) document.addEventListener(name, noteInput, { passive: true, capture: true });
    return () => {
      window.removeEventListener(SOUND_CHANGE_EVENT, onChange);
      window.removeEventListener(UI_SOUND_EVENT, onRequest);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('toggle', onToggle, true);
      for (const name of ['pointermove', 'pointerdown', 'keydown', 'touchstart'] as const) document.removeEventListener(name, noteInput, true);
    };
  }, []);

  return null;
}
