'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/** Bloc qui apparaît en douceur à l'entrée dans l'écran (classe `is-in`), sans effet avec « réduire les animations » ni sans JavaScript. */
export function RevealOnce({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') {
      node.classList.add('is-in');
      return undefined;
    }
    node.classList.add('is-armed');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          node.classList.add('is-in');
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${className} pr-reveal`}>
      {children}
    </div>
  );
}
