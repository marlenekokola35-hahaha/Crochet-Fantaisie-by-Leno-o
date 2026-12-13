'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PROCESS, PROCESS_DURATION_S, type ProcessTrack } from '@/content/process';

const GOLD = '#C5A15B';
const GREEN = '#0C2014';

/**
 * Un parcours (achat ou location) : six étapes sur une ligne verticale. Quand la carte entre dans l'écran, une animation GSAP de 5 secondes
 * (PROCESS_DURATION_S) déroule le parcours : chaque pastille s'allume à son tour, le trait d'or la relie à la suivante, le texte monte et s'éclaire.
 * Le temps est réparti ainsi : la dernière étape démarre 0,8 s avant la fin, un dernier fondu rend toutes les étapes lisibles à 5,0 s pile.
 * - Sans JavaScript, ou avec « réduire les animations » : tout est affiché tout de suite, rien ne bouge.
 * - Le bouton « Revoir les étapes » rejoue l'animation (disponible une fois terminée).
 */
function ProcessTrackCard({ track }: { track: ProcessTrack }) {
  const rootRef = useRef<HTMLElement>(null);
  const replay = useRef<(() => void) | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDone(false);
      return undefined;
    }
    let cancelled = false;
    let observer: IntersectionObserver | null = null;
    let revert = () => {};
    void import('gsap').then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {
        const steps = gsap.utils.toArray<HTMLElement>('.pr-step', root);
        const dots = gsap.utils.toArray<HTMLElement>('.pr-dot', root);
        const fills = gsap.utils.toArray<HTMLElement>('.pr-seg__fill', root);
        gsap.set(steps, { opacity: 0.16, y: 24 });
        gsap.set(dots, { scale: 0.55, backgroundColor: 'rgba(197,161,91,0)', color: GOLD });
        gsap.set(fills, { scaleY: 0, transformOrigin: 'top center' });

        const total = PROCESS_DURATION_S;
        const lastStart = total - 0.8;
        const count = steps.length;
        const startOf = (index: number) => (count > 1 ? (index / (count - 1)) * lastStart : 0);
        const timeline = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' }, onComplete: () => setDone(true) });

        steps.forEach((step, index) => {
          const at = startOf(index);
          timeline.to(step, { opacity: 1, y: 0, duration: 0.6 }, at);
          timeline.to(dots[index] ?? step, { scale: 1, backgroundColor: GOLD, color: GREEN, duration: 0.45, ease: 'back.out(2.4)' }, at);
          if (index > 0) timeline.to(steps[index - 1] ?? step, { opacity: 0.6, duration: 0.4 }, at);
          const fill = fills[index];
          if (fill && index < count - 1) timeline.to(fill, { scaleY: 1, duration: Math.max(startOf(index + 1) - at - 0.25, 0.2), ease: 'none' }, at + 0.25);
        });
        // Fin à 5,0 s : toutes les étapes redeviennent pleinement lisibles.
        timeline.to(steps, { opacity: 1, duration: 0.3, ease: 'none' }, total - 0.3);

        replay.current = () => {
          setDone(false);
          timeline.restart();
        };
        observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              timeline.play();
              observer?.disconnect();
            }
          },
          { threshold: 0.3 },
        );
        observer.observe(root);
      }, root);
      revert = () => context.revert();
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      replay.current = null;
      revert();
    };
  }, []);

  return (
    <article ref={rootRef} className="pr-card" aria-labelledby={`pr-${track.id}`}>
      <header className="pr-card__head">
        <span className="pr-card__index" aria-hidden="true">
          {track.index}
        </span>
        <h3 id={`pr-${track.id}`} className="pr-card__title">
          {track.title}
        </h3>
        <p className="pr-card__lead">{track.lead}</p>
      </header>
      <ol className="pr-steps">
        {track.steps.map((step, index) => (
          <li key={step.title} className="pr-step">
            <span className="pr-dot" aria-hidden="true">
              {index + 1}
            </span>
            {index < track.steps.length - 1 && (
              <span className="pr-seg" aria-hidden="true">
                <span className="pr-seg__fill" />
              </span>
            )}
            <h4 className="pr-step__title">{step.title}</h4>
            <p className="pr-step__text">{step.text}</p>
          </li>
        ))}
      </ol>
      <button type="button" className="pr-replay" onClick={() => replay.current?.()} hidden={!done}>
        {PROCESS.replayLabel}
      </button>
    </article>
  );
}

/** Texte et pied de section qui apparaissent en douceur à l'entrée dans l'écran (classe `is-in`), sans effet avec « réduire les animations ». */
function useRevealOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') {
      node.classList.add('is-in');
      return undefined;
    }
    node.classList.add('is-armed');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          node.classList.add('is-in');
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/**
 * « Comment ça marche ? » (texte de Leno'o, 12 déc. 2026) : le parcours d'achat d'une création, le parcours de location d'une robe, la création
 * personnalisée, puis le message de clôture. `embedded` : sans grand titre (la page /comment-ca-marche porte déjà le sien).
 */
export function ProcessBlock({ customHref = null, embedded = false }: { customHref?: string | null; embedded?: boolean }) {
  const customRef = useRevealOnce<HTMLDivElement>();
  const closingRef = useRevealOnce<HTMLDivElement>();
  return (
    <section id="etapes" className={embedded ? 'pr pr--embedded' : 'pr'} aria-labelledby={embedded ? undefined : 'process-title'}>
      {!embedded && (
        <header className="pr-head">
          <h2 id="process-title" className="pr-title">
            {PROCESS.title}
          </h2>
          <p className="pr-lead">{PROCESS.lead}</p>
        </header>
      )}

      <div className="pr-tracks">
        {PROCESS.tracks.map((track) => (
          <ProcessTrackCard key={track.id} track={track} />
        ))}
      </div>

      <div ref={customRef} className="pr-custom pr-reveal">
        <span className="pr-card__index" aria-hidden="true">
          {PROCESS.custom.index}
        </span>
        <h3 className="pr-card__title">{PROCESS.custom.title}</h3>
        <p className="pr-card__lead">{PROCESS.custom.lead}</p>
        <p className="pr-custom__text">{PROCESS.custom.text}</p>
        {customHref ? (
          <a className="pr-link" href={customHref} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page">
            {PROCESS.custom.cta}
          </a>
        ) : (
          <Link className="pr-link" href="/sur-mesure">
            {PROCESS.custom.cta}
          </Link>
        )}
      </div>

      <div ref={closingRef} className="pr-closing pr-reveal">
        <p className="pr-closing__title">{PROCESS.closing.title}</p>
        <p className="pr-closing__line">
          <strong>{PROCESS.closing.buy.label}</strong> {PROCESS.closing.buy.text}
        </p>
        <p className="pr-closing__line">
          <strong>{PROCESS.closing.rent.label}</strong> {PROCESS.closing.rent.text}
        </p>
      </div>
    </section>
  );
}
