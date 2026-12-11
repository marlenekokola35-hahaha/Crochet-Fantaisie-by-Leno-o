'use client';

import { useEffect } from 'react';

/**
 * En-tête fixe (10 déc. 2026) : transparent tout en haut de la page (posé sur le héros), vert du site dès qu'on a défilé, pour que le
 * texte ne passe jamais sous les liens. Ne rend rien : pose seulement `data-scrolled` sur `.site-header`.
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
