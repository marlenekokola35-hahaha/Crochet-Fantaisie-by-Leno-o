'use client';

import { useEffect, useState, type RefObject } from 'react';

/** Avancement (0 à 1) dans la section épinglée qui contient `ref` ; `null` quand l'épinglage est coupé (requête `media` non remplie). */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, media: string): number | null {
  const [progress, setProgress] = useState<number | null>(null);
  useEffect(() => {
    const section = ref.current?.closest('section');
    if (!section) return undefined;
    const query = window.matchMedia(media);
    const update = () => {
      if (!query.matches) return setProgress(null);
      const box = section.getBoundingClientRect();
      const length = box.height - window.innerHeight;
      setProgress(length > 0 ? Math.min(1, Math.max(0, -box.top / length)) : 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [ref, media]);
  return progress;
}
