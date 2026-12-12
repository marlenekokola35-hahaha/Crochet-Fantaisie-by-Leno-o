'use client';

import { useEffect } from 'react';

/**
 * Ne rend rien : pose seulement `data-scrolled` sur `.site-header` (« true » dès qu'on a défilé). Depuis le 12 déc. 2026 l'en-tête n'a plus
 * de fond : aucun style n'en dépend pour l'instant, l'attribut reste disponible pour un futur effet.
 */
export function HeaderScrollState() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header');
    if (!header) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      header.dataset.scrolled = window.scrollY > 8 ? 'true' : 'false';
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
