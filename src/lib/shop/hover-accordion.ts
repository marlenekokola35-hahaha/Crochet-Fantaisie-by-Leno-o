// Ouverture des accordéons au survol de la souris (écran avec souris seulement : au doigt et au clavier, rien ne change).
// Cœur PUR, sans navigateur : le branchement sur les <details> est dans components/shop/HoverAccordions.tsx.
//
// Règles, pour que l'ouverture au survol reste agréable et ne devienne jamais un piège :
//  - Intention : l'accordéon s'ouvre après 200 ms de survol, pas au simple passage de la souris.
//  - Mouvement réel : un accordéon ne s'ouvre que si la souris a bougé. Quand la page défile sous une souris immobile, ou quand un accordéon
//    qui s'ouvre fait glisser le suivant sous le pointeur, le navigateur renvoie un « mouvement » sans déplacement : il est ignoré (pas de cascade).
//  - Un seul accordéon ouvert par le survol à la fois ; en partir (450 ms) le referme.
//  - Un clic sur un accordéon ouvert par le survol le GARDE ouvert (la personne veut le lire), au lieu de le refermer. Le clic suivant le ferme.

export interface AccordionItem {
  isOpen: () => boolean;
  setOpen: (open: boolean) => void;
}

export interface HoverAccordionOptions {
  openDelayMs?: number;
  closeDelayMs?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

interface ItemState {
  inside: boolean;
  /** Dernière position connue de la souris sur cet accordéon ; null tant qu'elle n'a pas bougé depuis l'entrée. */
  lastX: number | null;
  lastY: number | null;
  openTimer: unknown;
  closeTimer: unknown;
  /** Ouvert PAR le survol (et pas encore « gardé » par un clic) : le départ de la souris le referme. */
  hoverOpened: boolean;
}

export const HOVER_OPEN_DELAY_MS = 200;
export const HOVER_CLOSE_DELAY_MS = 450;

export function createHoverAccordions(options: HoverAccordionOptions = {}) {
  const openDelay = options.openDelayMs ?? HOVER_OPEN_DELAY_MS;
  const closeDelay = options.closeDelayMs ?? HOVER_CLOSE_DELAY_MS;
  const setTimer = options.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  const states = new Map<AccordionItem, ItemState>();
  let hoverOpenedItem: AccordionItem | null = null;

  const stateOf = (item: AccordionItem): ItemState => {
    let state = states.get(item);
    if (!state) {
      state = { inside: false, lastX: null, lastY: null, openTimer: null, closeTimer: null, hoverOpened: false };
      states.set(item, state);
    }
    return state;
  };
  const cancel = (state: ItemState, which: 'openTimer' | 'closeTimer') => {
    if (state[which] !== null) {
      clearTimer(state[which]);
      state[which] = null;
    }
  };

  /** Referme, sans attendre, l'accordéon ouvert par le survol (quand un autre prend le relais). */
  const closeHoverOpened = (except: AccordionItem) => {
    const current = hoverOpenedItem;
    if (!current || current === except) return;
    const state = stateOf(current);
    cancel(state, 'closeTimer');
    if (state.hoverOpened && current.isOpen()) current.setOpen(false);
    state.hoverOpened = false;
    hoverOpenedItem = null;
  };

  return {
    /** La souris est (toujours) sur cet accordéon. `x`, `y` : position à l'écran. */
    pointerMove(item: AccordionItem, x: number, y: number): void {
      const state = stateOf(item);
      cancel(state, 'closeTimer'); // revenir sur l'accordéon annule sa fermeture
      if (!state.inside) {
        state.inside = true;
        state.lastX = null; // l'entrée ne compte pas comme un mouvement : il en faut un autre
        state.lastY = null;
      }
      const moved = state.lastX !== null && state.lastY !== null && (Math.abs(x - state.lastX) >= 1 || Math.abs(y - state.lastY) >= 1);
      state.lastX = x;
      state.lastY = y;
      if (!moved || item.isOpen() || state.openTimer !== null) return;
      state.openTimer = setTimer(() => {
        state.openTimer = null;
        if (!state.inside || item.isOpen()) return;
        closeHoverOpened(item);
        item.setOpen(true);
        state.hoverOpened = true;
        hoverOpenedItem = item;
      }, openDelay);
    },

    /** La souris a quitté cet accordéon (ou la fenêtre). */
    pointerLeave(item: AccordionItem): void {
      const state = stateOf(item);
      state.inside = false;
      state.lastX = null;
      state.lastY = null;
      cancel(state, 'openTimer');
      if (!state.hoverOpened || state.closeTimer !== null) return;
      state.closeTimer = setTimer(() => {
        state.closeTimer = null;
        if (state.inside || !state.hoverOpened) return;
        if (item.isOpen()) item.setOpen(false);
        state.hoverOpened = false;
        if (hoverOpenedItem === item) hoverOpenedItem = null;
      }, closeDelay);
    },

    /**
     * Clic sur le titre de l'accordéon. Vrai : ce clic « garde » un accordéon ouvert par le survol, il ne doit PAS le refermer (l'appelant annule le
     * comportement natif). Faux : comportement natif (ouvrir ou fermer).
     */
    click(item: AccordionItem): boolean {
      const state = stateOf(item);
      cancel(state, 'openTimer');
      cancel(state, 'closeTimer');
      if (state.hoverOpened && item.isOpen()) {
        state.hoverOpened = false;
        if (hoverOpenedItem === item) hoverOpenedItem = null;
        return true;
      }
      return false;
    },

    /** Annule tout (démontage, souris débranchée). */
    reset(): void {
      for (const state of states.values()) {
        cancel(state, 'openTimer');
        cancel(state, 'closeTimer');
        state.inside = false;
        state.hoverOpened = false;
      }
      hoverOpenedItem = null;
    },
  };
}
