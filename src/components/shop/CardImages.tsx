'use client';

import { Arrow } from './ProductGallery';
import { gsap } from 'gsap';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProductImage } from './ProductImage';

interface CardImage {
  url: string;
  alt: string;
}

/**
 * Photos d'une carte (v0.47) avec le balayage de « Studio Cinétique » : la photo qui arrive est révélée par un masque `clip-path` directionnel
 * (de droite à gauche en avançant, de gauche à droite en reculant), une lame lumineuse dorée suit le front, la photo sortante glisse en s'estompant.
 * Commandes : balayage au doigt ou à la souris (plus de 45 px), points. Retour à la première photo après la dernière. Sans mouvement si le visiteur
 * a demandé de réduire les animations. Un appui sur la photo ouvre la fiche (`href`), sauf après un balayage.
 */
export function CardImages({ images, href, sizes, priority = false, reserved = false }: { images: readonly CardImage[]; href: string; sizes: string; priority?: boolean; reserved?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const current = useRef(0);
  const swiped = useRef(false);
  const [active, setActive] = useState(0);
  const total = images.length;

  const sweepTo = useCallback(
    (target: number, forced?: 1 | -1) => {
      const element = root.current;
      if (!element || busy.current || total < 2) return;
      const from = current.current;
      const to = (target + total) % total;
      if (to === from) return;
      const direction = forced ?? (to > from ? 1 : -1);
      const slides = element.querySelectorAll<HTMLElement>('[data-slide]');
      const outgoing = slides[from];
      const incoming = slides[to];
      const beam = element.querySelector<HTMLElement>('[data-beam]');
      if (!outgoing || !incoming || !beam) return;
      current.current = to;
      setActive(to);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        outgoing.style.visibility = 'hidden';
        incoming.style.visibility = 'visible';
        return;
      }
      busy.current = true;
      const outInner = outgoing.firstElementChild;
      const inInner = incoming.firstElementChild;
      gsap.set(incoming, { visibility: 'visible', zIndex: 10, clipPath: direction > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' });
      gsap.set(outgoing, { zIndex: 5 });
      gsap.set(inInner, { x: direction > 0 ? 50 : -50, opacity: 0.25, scale: 1.12 });
      gsap.set(beam, { opacity: 1, left: direction > 0 ? '100%' : '0%' });
      gsap
        .timeline({
          onComplete: () => {
            gsap.set(outgoing, { visibility: 'hidden', zIndex: 1, clipPath: 'inset(0% 0% 0% 0%)' });
            gsap.set(incoming, { zIndex: 2 });
            gsap.set(outInner, { x: 0, opacity: 1 });
            gsap.set(beam, { opacity: 0 });
            busy.current = false;
          },
        })
        .to(incoming, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'expo.inOut' }, 0)
        .to(beam, { left: direction > 0 ? '0%' : '100%', duration: 0.85, ease: 'expo.inOut' }, 0)
        .to(outInner, { x: direction > 0 ? -45 : 45, opacity: 0.2, duration: 0.85, ease: 'expo.inOut' }, 0)
        .to(inInner, { x: 0, opacity: 1, duration: 0.85, ease: 'expo.out' }, 0.08)
        .to(inInner, { scale: 1, duration: 1, ease: 'power3.out' }, 0);
    },
    [total],
  );

  useEffect(() => {
    const element = root.current;
    if (!element || total < 2) return;
    let start: { x: number; y: number } | null = null;
    const onDown = (event: PointerEvent) => {
      start = { x: event.clientX, y: event.clientY };
      swiped.current = false;
    };
    const onUp = (event: PointerEvent) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 10) swiped.current = true; // le clic qui suit un balayage n'ouvre pas la fiche
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) sweepTo(current.current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    };
    element.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      element.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [total, sweepTo]);

  return (
    <div className="dc__imgs" ref={root} data-sweep="">
      <Link
        href={href}
        className="dc__slides"
        tabIndex={-1}
        aria-hidden="true"
        draggable={false}
        onClickCapture={(event) => {
          if (swiped.current) {
            event.preventDefault();
            event.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        {total === 0 ? (
          <ProductImage image={null} sizes={sizes} className="dc__img" />
        ) : (
          images.map((image, index) => (
            <span key={image.url} className="dc__slide" data-slide="" style={{ visibility: index === 0 ? 'visible' : 'hidden', zIndex: index === 0 ? 2 : 1 }}>
              <span className="dc__zoom">
                <ProductImage image={image} sizes={sizes} priority={priority && index === 0} className={reserved ? 'dc__img is-reserved' : 'dc__img'} />
              </span>
            </span>
          ))
        )}
      </Link>
      <span className="dc__beam" data-beam="" aria-hidden="true" />
      {total > 1 && (
        <>
          <button type="button" className="dc__nav dc__nav--prev" aria-label="Photo précédente" onClick={() => sweepTo(current.current - 1, -1)}><Arrow direction="prev" /></button>
          <button type="button" className="dc__nav dc__nav--next" aria-label="Photo suivante" onClick={() => sweepTo(current.current + 1, 1)}><Arrow direction="next" /></button>
        </>
      )}
      {total > 1 && (
        <div className="dc__dots" role="group" aria-label="Photos de la robe">
          {images.map((image, index) => (
            <button key={image.url} type="button" className={index === active ? 'is-on' : undefined} aria-label={`Photo ${index + 1} sur ${total}`} aria-current={index === active} onClick={() => sweepTo(index)} />
          ))}
        </div>
      )}
    </div>
  );
}
