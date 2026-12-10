'use client';

import { useEffect, useRef, useState } from 'react';

export interface StepGridItem {
  title: string;
  text: string;
}

/**
 * Grille des étapes de la location. Les étapes forment une suite : la numérotation est une information, pas une décoration.
 * Au défilement, l'étape qui croise le milieu de l'écran passe au premier plan (les autres restent lisibles, à 70 %) : on voit où l'on en est.
 * Sans JavaScript, ou avec « réduire les animations » : toutes les étapes sont au premier plan, rien ne bouge.
 */
export function StepGrid({ steps }: { steps: readonly StepGridItem[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [active, setActive] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    const list = listRef.current;
    if (!list || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const items = Array.from(list.children);
    const inBand = new Set<number>();
    // Bande étroite au centre de l'écran : une étape est « en cours » tant qu'elle la traverse.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = items.indexOf(entry.target);
          if (index === -1) continue;
          if (entry.isIntersecting) inBand.add(index);
          else inBand.delete(index);
        }
        setActive(new Set(inBand));
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    items.forEach((item) => observer.observe(item));
    setEnhanced(true);

    return () => observer.disconnect();
  }, []);

  return (
    <ol ref={listRef} className="steps" data-enhanced={enhanced ? 'true' : undefined}>
      {steps.map((step, index) => (
        <li key={step.title} className="steps__item" data-active={enhanced ? String(active.has(index)) : undefined}>
          <span className="steps__num" aria-hidden="true">
            {index + 1}
          </span>
          <h3 className="steps__title">{step.title}</h3>
          <p className="steps__text">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
