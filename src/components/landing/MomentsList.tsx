'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** Distance entre le curseur et le centre de l'image : l'image se pose à droite du curseur et ne cache pas le mot survolé. */
export const PREVIEW_OFFSET = 190;

/** Ramène `value` entre `min` et `max` ; si la boîte est plus petite que l'image (`max < min`), l'image se cale sur `min`. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Centre de l'image au survol, en pixels dans la boîte de la liste. L'image se pose à droite du curseur, puis son centre est ramené à une demi-image
 * des bords de la boîte : l'image entière reste dans la liste, quelle que soit la place du curseur (bord droit, premier ou dernier mot).
 */
export function previewCenter(pointer: { x: number; y: number }, box: { width: number; height: number }, preview: { width: number; height: number }): { x: number; y: number } {
  const halfWidth = preview.width / 2;
  const halfHeight = preview.height / 2;
  return {
    x: clamp(pointer.x + PREVIEW_OFFSET, halfWidth, box.width - halfWidth),
    y: clamp(pointer.y, halfHeight, box.height - halfHeight),
  };
}

interface MomentsListProps {
  items: readonly string[];
  /** Une image par moment, reprises en boucle s'il y a moins d'images que de moments. */
  images: readonly string[];
}

/**
 * Liste des moments (Mariage, Anniversaire…) avec image au survol (v0.21).
 * - Ordinateur (souris) : chaque ligne est un grand mot ; au survol, son image apparaît à côté du curseur et le suit en douceur (GSAP), les autres
 *   mots s'estompent. L'image reste TOUJOURS dans la boîte de la liste (14 déc. 2026) : près du bord droit elle s'arrête au bord au lieu de le dépasser
 *   (plus de barre de défilement horizontale ni de page qui bouge), et de même en haut et en bas. Avec « réduire les animations », l'image ne suit
 *   plus le curseur : elle reste fixe à droite de la liste.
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
    const root = rootRef.current;
    const preview = previewRef.current;
    if (event.pointerType !== 'mouse' || !root || !preview) return;
    const rect = root.getBoundingClientRect();
    // L'image est centrée sur (x, y) (xPercent/yPercent −50) : voir `previewCenter`.
    const center = previewCenter({ x: event.clientX - rect.left, y: event.clientY - rect.top }, rect, { width: preview.offsetWidth, height: preview.offsetHeight });
    mover.current?.x(center.x);
    mover.current?.y(center.y);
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
