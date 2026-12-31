'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  items: readonly string[];
  details: readonly string[];
  images: readonly string[];
}

/** Les moments défilent seuls, 3 s chacun (durée reprise par le trait de progression en CSS). Le défilement de la page ne les pilote pas. */
export function MomentsShowcase({ items, details, images }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const image = (i: number) => images[i % images.length] ?? '';

  // Ne tourne que lorsque la section est à l'écran ; rien d'automatique avec « réduire les animations ».
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const observer = new IntersectionObserver(([entry]) => setPlaying(Boolean(entry?.isIntersecting)), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => setActive((active + 1) % items.length), 3000);
    return () => window.clearTimeout(timer);
  }, [playing, active, items.length]);

  return (
    <div ref={ref} className={playing ? 'ms is-playing' : 'ms'}>
      <ul className="ms__list">
        {items.map((label, i) => (
          <li key={label}>
            <button type="button" className={i === active ? 'ms__item is-on' : 'ms__item'} aria-pressed={i === active} onClick={() => setActive(i)}>
              {label}
              <span className="ms__detail">{details[i]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="ms__thumbs" aria-hidden="true">
        {items.map((label, i) => (
          <button key={label} type="button" tabIndex={-1} className={i === active ? 'is-on' : ''} onClick={() => setActive(i)}>
            <img src={image(i)} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      <div className="ms__visual" aria-hidden="true">
        {items.map((label, i) => (
          <img key={label} className={i === active ? 'is-on' : ''} src={image(i)} alt="" loading="lazy" />
        ))}
      </div>
    </div>
  );
}
