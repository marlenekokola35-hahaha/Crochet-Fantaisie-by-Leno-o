'use client';

import { useEffect } from 'react';

/** Passe l'en-tête en vert foncé (classe `on-light`) quand un bloc clair `data-header-light` est dessous. */
export function HeaderTone() {
  useEffect(() => {
    const update = () => {
      const light = Array.from(document.querySelectorAll('[data-header-light]')).some((node) => {
        const box = node.getBoundingClientRect();
        return box.top <= 40 && box.bottom >= 80;
      });
      document.documentElement.classList.toggle('on-light', light);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.documentElement.classList.remove('on-light');
    };
  }, []);
  return null;
}
