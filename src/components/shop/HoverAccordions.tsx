'use client';

import { useEffect } from 'react';
import { createHoverAccordions, type AccordionItem } from '@/lib/shop/hover-accordion';

/**
 * Les accordéons du site public (questions fréquentes : éléments `<details>`) s'ouvrent au survol de la souris. Écrans avec souris seulement :
 * au doigt et au clavier, rien ne change (on touche ou on appuie sur Entrée comme avant). Les règles (délai, vrai mouvement, un seul ouvert à la
 * fois, clic qui garde ouvert) sont dans lib/shop/hover-accordion.ts. Un accordéon peut refuser le survol avec `data-no-hover`.
 * Le son d'ouverture et de fermeture est joué par UiSounds, à partir de l'évènement `toggle` : il suit l'ouverture, quelle qu'en soit la cause.
 */
export function HoverAccordions() {
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    let cleanup: (() => void) | null = null;

    const install = () => {
      const controller = createHoverAccordions();
      const items = new WeakMap<HTMLDetailsElement, AccordionItem>();
      const itemOf = (details: HTMLDetailsElement): AccordionItem => {
        let item = items.get(details);
        if (!item) {
          item = { isOpen: () => details.open, setOpen: (open) => void (details.open = open) };
          items.set(details, item);
        }
        return item;
      };
      const detailsAt = (target: EventTarget | null): HTMLDetailsElement | null => {
        const found = target instanceof Element ? target.closest('details') : null;
        return found && !found.closest('[data-no-hover]') ? found : null;
      };

      let hovered: HTMLDetailsElement | null = null;
      const leave = () => {
        if (hovered) controller.pointerLeave(itemOf(hovered));
        hovered = null;
      };
      const onMove = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        const details = detailsAt(event.target);
        if (details !== hovered) leave();
        hovered = details;
        if (details) controller.pointerMove(itemOf(details), event.screenX, event.screenY);
      };
      const onClick = (event: MouseEvent) => {
        // `detail` vaut 0 pour un appui clavier (Entrée, Espace) : le clavier garde son comportement normal.
        if (event.detail === 0 || !(event.target instanceof Element)) return;
        const summary = event.target.closest('summary');
        const details = summary?.parentElement;
        if (!(details instanceof HTMLDetailsElement) || !detailsAt(details)) return;
        if (controller.click(itemOf(details))) event.preventDefault();
      };

      document.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('click', onClick, true);
      document.documentElement.addEventListener('mouseleave', leave);
      return () => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('click', onClick, true);
        document.documentElement.removeEventListener('mouseleave', leave);
        controller.reset();
      };
    };

    const sync = () => {
      cleanup?.();
      cleanup = query.matches ? install() : null;
    };
    sync();
    query.addEventListener('change', sync);
    return () => {
      query.removeEventListener('change', sync);
      cleanup?.();
    };
  }, []);

  return null;
}
