'use client';

import { useEffect, useRef } from 'react';

/** Compte de 0 jusqu'à la valeur quand le chiffre arrive à l'écran. La valeur finale reste dans le HTML (référencement, sans JavaScript). */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const match = /^(\D*)(\d+)(\D*)$/.exec(value);
    if (!el || !match || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const [, before, digits, after] = match;
    let frame = 0;
    const show = (n: number) => { el.textContent = `${before}${n}${after}`; };
    show(0);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / 1800));
        show(Math.round(Number(digits) * (1 - (1 - t) ** 3)));
        if (t < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      show(Number(digits));
    };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
