'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

interface MomentsListProps {
  items: readonly string[];
  /** Une image par moment, reprises en boucle s'il y a moins d'images que de moments. */
  images: readonly string[];
}

/**
 * Liste des moments (Mariage, Anniversaire…) avec image au survol (v0.21).
 * - Ordinateur (souris) : chaque ligne est un grand mot ; au survol, son image apparaît à côté du curseur et le suit en douceur (GSAP), les autres
 *   mots s'estompent. Avec « réduire les animations », l'image ne suit plus le curseur : elle reste fixe à droite de la liste.
 * - Téléphone et tablette tactile : pas de survol ; chaque ligne porte sa vignette (images du loader EN ATTENDANT les vraies photos).
 * Au clavier, le focus d'une ligne montre aussi son image. Les images sont décoratives (alt vide) : le mot fait foi.
 */
export function MomentsList({ items, images }: MomentsListProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const mover = useRef<{ x: (value: number) => void; y: (value: number) => void } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const imageAt = (index: number): string => images[index % images.length] ?? '';

  useEffect(() => {
    const root = rootRef.current;
    const preview = previewRef.current;
    if (!root || !preview) return undefined;
    if (!window.matchMedia('(hover: hover) and (min-width: 900px)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.dataset.still = 'true';
      return () => {
        delete root.dataset.still;
      };
    }
    let cancelled = false;
    let stop = () => {};
    void import('gsap').then(({ gsap }) => {
      if (cancelled) return;
      const rect = root.getBoundingClientRect();
      gsap.set(preview, { xPercent: -50, yPercent: -50, x: rect.width * 0.7, y: rect.height / 2 });
      mover.current = { x: gsap.quickTo(preview, 'x', { duration: 0.6, ease: 'power3.out' }), y: gsap.quickTo(preview, 'y', { duration: 0.6, ease: 'power3.out' }) };
      stop = () => {
        gsap.killTweensOf(preview);
        mover.current = null;
      };
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  function handleMove(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== 'mouse' || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    // L'image se pose à droite du curseur : elle ne cache jamais le mot survolé.
    mover.current?.x(event.clientX - rect.left + 190);
    mover.current?.y(event.clientY - rect.top);
  }

  return (
    <div ref={rootRef} className="mo" data-active={active === null ? undefined : 'true'}>
      <ul className="mo__list" onPointerMove={handleMove} onPointerLeave={() => setActive(null)}>
        {items.map((label, index) => (
          <li key={label} className={active === index ? 'mo__item is-active' : 'mo__item'} onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(index)}>
            <span className="mo__label" tabIndex={0} onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
              {label}
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mo__thumb" src={imageAt(index)} alt="" width={96} height={120} loading="lazy" decoding="async" />
          </li>
        ))}
      </ul>
      <div ref={previewRef} className="mo__preview" data-show={active === null ? 'false' : 'true'} aria-hidden="true">
        {items.map((label, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={label} className={active === index ? 'mo__preview-img is-on' : 'mo__preview-img'} src={imageAt(index)} alt="" width={288} height={360} loading="lazy" decoding="async" />
        ))}
      </div>
    </div>
  );
}
