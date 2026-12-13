'use client';

import { SwashTitle } from '@/components/shop/SwashText';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnimationEvent, CSSProperties, FocusEvent, KeyboardEvent, PointerEvent } from 'react';
import { PROCESS, PROCESS_SLIDE_MS, type ProcessTrack } from '@/content/process';

const pad = (value: number) => String(value).padStart(2, '0');

function Icon({ name }: { name: 'prev' | 'next' | 'pause' | 'play' }) {
  const common = { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: false } as const;
  if (name === 'prev') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 3 5 8l5 5" />
      </svg>
    );
  }
  if (name === 'next') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 3 5 5-5 5" />
      </svg>
    );
  }
  if (name === 'pause') {
    return (
      <svg {...common} fill="currentColor">
        <rect x="3.5" y="2.5" width="3" height="11" rx="0.6" />
        <rect x="9.5" y="2.5" width="3" height="11" rx="0.6" />
      </svg>
    );
  }
  return (
    <svg {...common} fill="currentColor">
      <path d="M4.5 2.5v11l9-5.5z" />
    </svg>
  );
}

/**
 * Un parcours (achat ou location) en diaporama : une étape à la fois, qui change TOUTE SEULE toutes les 4 secondes (PROCESS_SLIDE_MS), la même logique
 * sur téléphone et sur ordinateur. La barre d'or de l'étape en cours se remplit pendant ces 4 secondes ; c'est la fin de ce remplissage
 * (`animationend`) qui passe à l'étape suivante, donc la barre et le changement ne se décalent jamais, même après une pause.
 *
 * - Le défilement s'arrête : au survol à la souris, quand un bouton a le focus au clavier, quand le parcours n'est plus à l'écran, et avec le
 *   bouton pause (règle d'accessibilité : tout contenu qui bouge seul doit pouvoir être arrêté).
 * - Navigation : flèches, barres d'étapes, touches ← →, balayage du doigt sur téléphone. Après la dernière étape, retour à la première.
 * - Sans JavaScript, ou avec « réduire les animations » : les six étapes s'affichent l'une sous l'autre, rien ne bouge (voir v21.css).
 */
export function ProcessSlider({ track }: { track: ProcessTrack }) {
  const count = track.steps.length;
  const rootRef = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false); // script démarré et mouvement autorisé (pas de « réduire les animations »)
  const [inView, setInView] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const go = useCallback((target: number) => setIndex(((target % count) + count) % count), [count]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setLive(!query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);

  // Le décompte ne démarre que lorsque le parcours est à l'écran (la bande centrale de la fenêtre) : l'étape 1 reste affichée au repos avant.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !live) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (last) setInView(last.isIntersecting);
      },
      { rootMargin: '-10% 0px -10% 0px' },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [live]);

  const playing = live && inView && !userPaused && !hovered && !focused;

  const onFillEnd = (event: AnimationEvent<HTMLSpanElement>) => {
    if (event.animationName === 'pr-fill') go(index + 1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(index - 1);
    }
  };

  // Le focus « clavier » met en pause ; un clic de souris sur une barre ne doit pas bloquer le défilement pour de bon.
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    let visible = true;
    try {
      visible = event.target.matches(':focus-visible');
    } catch {
      /* navigateur ancien : on met en pause par prudence */
    }
    if (visible) setFocused(true);
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return;
    swipe.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
  };

  return (
    <article
      ref={rootRef}
      className="pr-card"
      aria-labelledby={`pr-${track.id}`}
      aria-roledescription="carousel"
      data-playing={playing ? 'true' : 'false'}
      style={{ '--pr-i': index, '--pr-slide-ms': `${PROCESS_SLIDE_MS}ms` } as CSSProperties}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <header className="pr-card__head">
        <span className="pr-card__index" aria-hidden="true">
          {track.index}
        </span>
        <h3 id={`pr-${track.id}`} className="pr-card__title">
          <SwashTitle text={track.title} />
        </h3>
        <p className="pr-card__lead">{track.lead}</p>
      </header>

      <div
        className="pr-viewport"
        aria-live={playing ? 'off' : 'polite'}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >
        <ol className="pr-steps">
          {track.steps.map((step, position) => (
            <li key={step.title} className="pr-step" data-active={position === index ? 'true' : 'false'} aria-hidden={live && position !== index ? true : undefined}>
              <span className="pr-step__num" aria-hidden="true">
                {pad(position + 1)}
                <span className="pr-step__of">/ {pad(count)}</span>
              </span>
              <h4 className="pr-step__title">{step.title}</h4>
              <p className="pr-step__text">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="pr-controls">
        <div className="pr-bars" role="group" aria-label={PROCESS.controls.group}>
          {track.steps.map((step, position) => (
            <button
              key={step.title}
              type="button"
              className="pr-bar"
              data-state={position === index ? 'active' : position < index ? 'past' : 'future'}
              aria-label={`${PROCESS.controls.goTo} ${position + 1} : ${step.title}`}
              aria-current={position === index ? 'step' : undefined}
              onClick={() => go(position)}
            >
              <span className="pr-bar__fill" onAnimationEnd={position === index ? onFillEnd : undefined} />
            </button>
          ))}
        </div>
        <div className="pr-buttons">
          <span className="pr-arrows">
            <button type="button" className="pr-ctl" aria-label={PROCESS.controls.prev} onClick={() => go(index - 1)}>
              <Icon name="prev" />
            </button>
            <button type="button" className="pr-ctl" aria-label={PROCESS.controls.next} onClick={() => go(index + 1)}>
              <Icon name="next" />
            </button>
          </span>
          <button type="button" className="pr-ctl" aria-label={userPaused ? PROCESS.controls.play : PROCESS.controls.pause} onClick={() => setUserPaused((value) => !value)}>
            <Icon name={userPaused ? 'play' : 'pause'} />
          </button>
        </div>
      </div>
    </article>
  );
}
