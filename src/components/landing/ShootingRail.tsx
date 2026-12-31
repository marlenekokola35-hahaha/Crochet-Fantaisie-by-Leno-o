'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useScrollProgress } from './useScrollProgress';

/** Défilement horizontal piloté par le défilement vertical. « Réduire les animations » : la rangée se fait glisser à la main. */
export function ShootingRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  const progress = useScrollProgress(ref, '(prefers-reduced-motion: no-preference)');
  const pinned = progress !== null;

  useEffect(() => {
    const rail = ref.current;
    const row = track.current;
    if (!rail || !row) return undefined;
    const measure = () => setDistance(Math.max(0, row.scrollWidth - rail.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  // La hauteur du bloc donne la course du défilement : un pixel vertical pour un pixel horizontal.
  return (
    <div ref={ref} className={pinned ? 'rail is-pinned' : 'rail'} style={pinned ? { height: `calc(100svh + ${distance}px)` } : undefined}>
      <div className="rail__pin" data-header-light="">
        <div ref={track} className="rail__track" style={pinned ? { transform: `translate3d(${-progress * distance}px, 0, 0)` } : undefined}>
          {children}
        </div>
      </div>
    </div>
  );
}
