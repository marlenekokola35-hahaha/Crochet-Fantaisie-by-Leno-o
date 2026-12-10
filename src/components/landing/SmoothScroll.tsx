'use client';

import { useEffect } from 'react';

interface SmoothScrollInstance {
  raf: (time: number) => void;
  destroy: () => void;
}

/**
 * Défilement fluide (Lenis) de l'accueil seulement (lot J). N'ajoute aucun élément à la page.
 * - Chargé à la demande : le visiteur qui réduit les animations ne télécharge même pas la bibliothèque.
 * - Souris et molette uniquement : sur téléphone, le défilement tactile natif est conservé (la scène vidéo reste fidèle au doigt).
 * - Lenis fait défiler la vraie fenêtre : `position: sticky` et l'événement `scroll` de la scène vidéo continuent de fonctionner.
 * - Ignore les <dialog> (menu, cookies) et tout élément marqué `data-lenis-prevent`.
 * - Détruit au départ de la page : aucun autre écran n'est touché (jamais dans l'admin).
 */
export function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return undefined;

    let instance: SmoothScrollInstance | null = null;
    let frame = 0;
    let cancelled = false;

    void import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
        anchors: true,
        prevent: (node: Element) => node.closest('dialog, [data-lenis-prevent]') !== null,
      });
      instance = lenis;
      const loop = (time: number) => {
        lenis.raf(time);
        frame = window.requestAnimationFrame(loop);
      };
      frame = window.requestAnimationFrame(loop);
    });

    return () => {
      cancelled = true;
      if (frame !== 0) window.cancelAnimationFrame(frame);
      instance?.destroy();
    };
  }, []);

  return null;
}
