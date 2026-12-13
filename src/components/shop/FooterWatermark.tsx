'use client';

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/shop/motion';

// « BY LENO’O » dans la police des titres, avec le N calligraphié.
const LETTERS = Array.from('BY LENO’O');

/** Les lettres sortent du bloc une à une au fil du défilement. */
export function FooterWatermark() {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg || prefersReducedMotion()) return undefined;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const rect = svg.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
      svg.querySelectorAll<HTMLSpanElement>('span').forEach((letter, i) => {
        const t = Math.min(1, Math.max(0, progress * 1.8 - i * 0.09));
        letter.style.transform = `translateY(${(1 - t) ** 3 * 100}%)`;
      });
    };
    const request = () => { if (!frame) frame = window.requestAnimationFrame(paint); };
    paint();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
    };
  }, []);
  return (
    <p ref={ref} className="fz-mark" aria-hidden="true">
      {LETTERS.map((letter, i) => (
        <span key={i} className={letter === 'N' ? 'fz-mark__script' : undefined}>{letter === ' ' ? '\u00a0' : letter}</span>
      ))}
    </p>
  );
}
