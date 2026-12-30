'use client';

import { useEffect, useRef, useState } from 'react';
import { useScrollProgress } from './useScrollProgress';

interface Props {
  items: readonly string[];
  details: readonly string[];
  images: readonly string[];
}

/** Animation « Ce que vous allez aimer » : sur ordinateur la section reste épinglée et le défilement passe d'un moment à l'autre ; sur téléphone, on touche un nom. */
export function MomentsShowcase({ items, details, images }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const progress = useScrollProgress(ref, '(min-width: 761px) and (prefers-reduced-motion: no-preference)');
  const image = (i: number) => images[i % images.length] ?? '';

  useEffect(() => {
    if (progress !== null) setActive(Math.min(items.length - 1, Math.floor(progress * items.length)));
  }, [progress, items.length]);

  // Épinglé : on défile jusqu'à la tranche du moment choisi, sinon le défilement reprendrait la main.
  function choose(i: number) {
    setActive(i);
    const section = ref.current?.closest('section');
    if (progress === null || !section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((i + 0.5) / items.length) * (section.offsetHeight - window.innerHeight), behavior: 'smooth' });
  }

  return (
    <div ref={ref} className="ms">
      <ul className="ms__list">
        {items.map((label, i) => (
          <li key={label}>
            <button type="button" className={i === active ? 'ms__item is-on' : 'ms__item'} aria-pressed={i === active} onClick={() => choose(i)}>
              {label}
              <span className="ms__detail">{details[i]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="ms__thumbs" aria-hidden="true">
        {items.map((label, i) => (
          <button key={label} type="button" tabIndex={-1} className={i === active ? 'is-on' : ''} onClick={() => choose(i)}>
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
