'use client';

import { gsap } from 'gsap';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ProductImage } from './ProductImage';

export function Arrow({ direction }: { direction: 'prev' | 'next' }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={direction === 'prev' ? 'M15 4l-8 8 8 8' : 'M9 4l8 8-8 8'} />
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [big, setBig] = useState(false);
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
        <button type="button" className="gallery-round gallery-zoom" aria-label="Agrandir la photo" onClick={() => { setBig(false); dialog.current?.showModal(); }}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M8 11h6M11 8v6" /></svg>
        </button>
        <dialog ref={dialog} className="gallery-lightbox" aria-label="Photo agrandie">
          <div data-lenis-prevent="">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {slides[index] && <img src={slides[index]!.url} alt={slides[index]!.alt} className={big ? 'is-big' : undefined} onClick={() => setBig(!big)} />}
          </div>
          <button type="button" className="gallery-round gallery-close" aria-label="Fermer" onClick={() => dialog.current?.close()}>✕</button>
          {count > 1 && (
            <>
              <button type="button" className="gallery-round gallery-back" aria-label="Photo agrandie précédente" onClick={() => goTo(index - 1, -1)}>‹</button>
              <button type="button" className="gallery-round gallery-forth" aria-label="Photo agrandie suivante" onClick={() => goTo(index + 1, 1)}>›</button>
            </>
          )}
        </dialog>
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
