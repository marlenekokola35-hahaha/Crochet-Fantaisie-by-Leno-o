import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOVER_CLOSE_DELAY_MS, HOVER_OPEN_DELAY_MS, createHoverAccordions, type AccordionItem } from '@/lib/shop/hover-accordion';

const makeItem = (open = false): AccordionItem & { open: boolean } => {
  const item = { open, isOpen: () => item.open, setOpen: (value: boolean) => void (item.open = value) };
  return item;
};
/** Entrée de la souris sur l'accordéon (aucun mouvement compté), puis un vrai mouvement. */
const hover = (controller: ReturnType<typeof createHoverAccordions>, item: AccordionItem, x = 100, y = 100) => {
  controller.pointerMove(item, x, y);
  controller.pointerMove(item, x + 4, y + 2);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('ouverture des accordéons au survol', () => {
  it('s’ouvre après le délai d’intention, pas au simple passage', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS - 20);
    expect(item.open).toBe(false);
    vi.advanceTimersByTime(40);
    expect(item.open).toBe(true);
  });

  it('un passage rapide (la souris repart avant le délai) n’ouvre rien', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS - 50);
    controller.pointerLeave(item);
    vi.advanceTimersByTime(1000);
    expect(item.open).toBe(false);
  });

  it('sans mouvement réel (page qui défile sous une souris immobile), rien ne s’ouvre', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    controller.pointerMove(item, 100, 100); // entrée
    controller.pointerMove(item, 100, 100); // « mouvement » synthétique sans déplacement
    controller.pointerMove(item, 100, 100);
    vi.advanceTimersByTime(2000);
    expect(item.open).toBe(false);
  });

  it('pas de cascade : l’accordéon qui s’ouvre fait glisser le suivant sous la souris immobile, il ne s’ouvre pas', () => {
    const controller = createHoverAccordions();
    const first = makeItem();
    const second = makeItem();
    hover(controller, first);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 10);
    expect(first.open).toBe(true);
    controller.pointerLeave(first);
    controller.pointerMove(second, 104, 102); // le navigateur renvoie la même position sous le nouvel élément
    controller.pointerMove(second, 104, 102);
    vi.advanceTimersByTime(2000);
    expect(second.open).toBe(false);
  });

  it('un seul accordéon ouvert par le survol à la fois : le suivant referme le précédent', () => {
    const controller = createHoverAccordions();
    const first = makeItem();
    const second = makeItem();
    hover(controller, first);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 10);
    controller.pointerLeave(first);
    hover(controller, second, 300, 300);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 10);
    expect(second.open).toBe(true);
    expect(first.open).toBe(false);
  });

  it('quand la souris s’en va, l’accordéon ouvert par le survol se referme après un court délai ; y revenir à temps annule la fermeture', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 10);
    controller.pointerLeave(item);
    vi.advanceTimersByTime(HOVER_CLOSE_DELAY_MS - 50);
    controller.pointerMove(item, 120, 120); // retour
    vi.advanceTimersByTime(2000);
    expect(item.open).toBe(true);
    controller.pointerLeave(item);
    vi.advanceTimersByTime(HOVER_CLOSE_DELAY_MS + 10);
    expect(item.open).toBe(false);
  });

  it('un clic sur un accordéon ouvert par le survol le garde ouvert (le clic ne le referme pas) ; le clic suivant le ferme normalement', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 10);
    expect(controller.click(item)).toBe(true); // l'appelant annule le comportement natif
    controller.pointerLeave(item);
    vi.advanceTimersByTime(HOVER_CLOSE_DELAY_MS + 100);
    expect(item.open).toBe(true); // gardé ouvert : le départ de la souris ne le referme plus
    expect(controller.click(item)).toBe(false); // clic suivant : natif, donc il se ferme
  });

  it('un accordéon ouvert par un clic (ou déjà ouvert) n’est jamais refermé par le survol', () => {
    const controller = createHoverAccordions();
    const item = makeItem(true);
    hover(controller, item);
    controller.pointerLeave(item);
    vi.advanceTimersByTime(5000);
    expect(item.open).toBe(true);
  });

  it('un clic pendant le délai d’intention annule l’ouverture programmée (le clic natif ouvre, une seule fois)', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    expect(controller.click(item)).toBe(false);
    item.open = true; // ouverture native par le clic
    vi.advanceTimersByTime(1000);
    expect(item.open).toBe(true);
  });

  it('reset() annule tout (démontage ou souris débranchée)', () => {
    const controller = createHoverAccordions();
    const item = makeItem();
    hover(controller, item);
    controller.reset();
    vi.advanceTimersByTime(2000);
    expect(item.open).toBe(false);
  });
});
