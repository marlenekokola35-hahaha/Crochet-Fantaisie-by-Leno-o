'use client';

import { gsap } from 'gsap';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ProductImage } from './ProductImage';

function Arrow({ direction }: { direction: 'prev' | 'next' }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={direction === 'prev' ? 'M19 12H5M11 6l-6 6 6 6' : 'M5 12h14M13 6l6 6-6 6'} />
    </svg>
  );
}

/**
 * Galerie balayable (cahier §4.3) : les photos défilent au doigt (défilement natif aimanté), avec flèches
 * précédent/suivant en surimpression et pastilles de position. La première photo est chargée en priorité (LCP).
 */
export function ProductGallery({ images, name }: { images: ReadonlyArray<{ url: string; alt: string }>; name: string }) {
  const slideRefs = useRef<Array<HTMLLIElement | null>>([]);
  const beam = useRef<HTMLSpanElement>(null);
  const last = useRef({ index: 0, direction: 1 });
  const start = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;

  const goTo = useCallback(
    (target: number, direction = target > index ? 1 : -1) => {
      if (count < 2) return;
      last.current = { index, direction };
      setIndex((target + count) % count);
    },
    [count, index],
  );

  // Balayage cinétique : la photo entrante se découvre derrière une lame lumineuse.
  useLayoutEffect(() => {
    const { index: previous, direction } = last.current;
    const incoming = slideRefs.current[index];
    const outgoing = slideRefs.current[previous];
    if (previous === index || !incoming || !outgoing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      const ease = 'expo.inOut';
      const duration = 0.85;
      gsap.set(outgoing, { visibility: 'visible', zIndex: 1 });
      gsap.set(incoming, { zIndex: 2 });
      gsap.timeline({ onComplete: () => void gsap.set([incoming, outgoing], { clearProps: 'all' }) })
        .fromTo(incoming, { clipPath: direction === 1 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration, ease }, 0)
        .fromTo(beam.current, { opacity: 1, left: direction === 1 ? '100%' : '0%' }, { left: direction === 1 ? '0%' : '100%', duration, ease }, 0)
        .fromTo(outgoing.firstElementChild, { x: 0, opacity: 1 }, { x: -80 * direction, opacity: 0.2, duration, ease }, 0)
        .fromTo(incoming.firstElementChild, { x: 90 * direction, scale: 1.12 }, { x: 0, scale: 1, duration, ease: 'expo.out' }, 0.08)
        .set(beam.current, { opacity: 0 });
    });
    return () => context.revert();
  }, [index]);

  const slides = count > 0 ? images : [null];

  return (
    <div className="gallery" role="group" aria-roledescription="carrousel" aria-label={`Photos de ${name}`}>
      <div className="gallery-stage">
        <ul
          className="gallery-track is-wipe"
          tabIndex={count > 1 ? 0 : -1}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') goTo(index - 1, -1);
            if (event.key === 'ArrowRight') goTo(index + 1, 1);
          }}
          onPointerDown={(event) => {
            start.current = event.clientX;
          }}
          onPointerUp={(event) => {
            const dx = start.current === null ? 0 : event.clientX - start.current;
            start.current = null;
            if (Math.abs(dx) > 40) goTo(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
          }}
          onDragStart={(event) => event.preventDefault()}
        >
          {slides.map((image, position) => (
            <li key={image?.url ?? 'placeholder'} ref={(node) => { slideRefs.current[position] = node; }} className={position === index ? 'gallery-slide is-active' : 'gallery-slide'} aria-hidden={position !== index} role="group" aria-roledescription="diapositive" aria-label={`Photo ${position + 1} sur ${slides.length}`}>
              <ProductImage image={image} sizes="(min-width: 900px) 50vw, 100vw" priority={position === 0} widths={[480, 720, 960, 1200]} />
            </li>
          ))}
        </ul>
        <span className="gallery-beam" ref={beam} aria-hidden="true" />
        {count > 1 && (
          <>
            <button type="button" className="gallery-arrow gallery-prev" onClick={() => goTo(index - 1, -1)} aria-label="Photo précédente">
              <Arrow direction="prev" />
            </button>
            <button type="button" className="gallery-arrow gallery-next" onClick={() => goTo(index + 1, 1)} aria-label="Photo suivante">
              <Arrow direction="next" />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="gallery-dots">
          {images.map((image, position) => (
            <button key={image.url} type="button" className="gallery-dot" aria-label={`Voir la photo ${position + 1} sur ${count}`} aria-current={position === index ? 'true' : undefined} onClick={() => goTo(position)} />
          ))}
        </div>
      )}
    </div>
  );
}
