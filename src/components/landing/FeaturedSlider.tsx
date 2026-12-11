'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DressCard } from '@/components/shop/DressCard';
import type { DressCardData } from '@/server/services/rental-catalog.queries';

const AUTOPLAY_MS = 4000;
const RESUME_AFTER_TOUCH_MS = 8000;

/**
 * Curseur des robes de l'accueil (CDC §17.2) : défilement automatique toutes les 4 secondes ; pause au survol, au focus et au toucher
 * (reprise 8 s après le dernier geste) ; à l'arrêt quand le curseur n'est pas à l'écran ou l'onglet masqué ; JAMAIS d'avance automatique avec
 * « réduire les animations ». Les cartes restent défilables au doigt et au clavier (boutons Précédente / Suivante).
 */
export function FeaturedSlider({ dresses }: { dresses: readonly DressCardData[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const pausedUntil = useRef(0);
  const [canScroll, setCanScroll] = useState(false);

  const step = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null | undefined;
    if (!track || !card) return;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const width = card.getBoundingClientRect().width + gap;
    const max = track.scrollWidth - track.clientWidth;
    let left = track.scrollLeft + direction * width;
    if (direction === 1 && track.scrollLeft >= max - 4) left = 0; // fin atteinte : retour au début
    if (direction === -1 && track.scrollLeft <= 4) left = max;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const measure = () => setCanScroll(track.scrollWidth - track.clientWidth > 4);
    measure();
    window.addEventListener('resize', measure);

    const pause = (ms: number) => {
      pausedUntil.current = Date.now() + ms;
    };
    const holdWhile = () => pause(Number.POSITIVE_INFINITY);
    const release = () => pause(RESUME_AFTER_TOUCH_MS);
    track.addEventListener('pointerenter', holdWhile);
    track.addEventListener('pointerleave', release);
    track.addEventListener('focusin', holdWhile);
    track.addEventListener('focusout', release);
    track.addEventListener('touchstart', release, { passive: true });

    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
    }, { threshold: 0.4 });
    observer.observe(track);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = reduced
      ? 0
      : window.setInterval(() => {
          if (!visible || document.hidden || Date.now() < pausedUntil.current) return;
          if (track.scrollWidth - track.clientWidth > 4) step(1);
        }, AUTOPLAY_MS);

    return () => {
      if (timer) window.clearInterval(timer);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      track.removeEventListener('pointerenter', holdWhile);
      track.removeEventListener('pointerleave', release);
      track.removeEventListener('focusin', holdWhile);
      track.removeEventListener('focusout', release);
      track.removeEventListener('touchstart', release);
    };
  }, [step]);

  return (
    <div className="slider">
      <ul ref={trackRef} className="slider__track" aria-label="Robes à découvrir">
        {dresses.map((dress, index) => (
          <DressCard key={dress.id} dress={dress} priority={index === 0} />
        ))}
      </ul>
      {canScroll ? (
        <div className="slider__controls">
          <button type="button" className="slider__btn" onClick={() => step(-1)} data-track="slider_prev">
            Précédente
          </button>
          <button type="button" className="slider__btn" onClick={() => step(1)} data-track="slider_next">
            Suivante
          </button>
        </div>
      ) : null}
    </div>
  );
}
