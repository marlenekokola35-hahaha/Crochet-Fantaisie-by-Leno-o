'use client';

import { useEffect, useRef, useState } from 'react';

import { activeBeatIndex, pickSource, sectionProgress, smoothTime, timeForProgress } from '@/lib/scroll-video';

// Scène « vidéo pilotée par le scroll » de l'accueil (plan maj 8, lot I). Pas de dépendance : la vidéo avance quand
// on défile (`currentTime` suit la progression, avec amortissement), les légendes apparaissent une à une.
//
// Amélioration progressive :
// - rendu serveur et sans JavaScript : image de repli + légendes en liste, rien n'est perdu ;
// - « réduire les animations » demandé, ou vidéo qui ne se charge pas : même rendu statique ;
// - sinon, après l'hydratation : scène collée en haut de l'écran pendant `lengthVh` hauteurs d'écran.
// Les légendes restent TOUTES dans le DOM (lecteurs d'écran) : seule l'apparence change.
//
// Styles : src/styles/scroll-video.css. Aucun ancêtre de la section ne doit avoir `overflow: hidden|auto`
// (cela casse `position: sticky`). Définir `beats` en constante hors du composant parent.

export interface ScrollVideoBeat {
  /** Départ de la légende dans la progression (0 à 1), rangé par ordre croissant. */
  at: number;
  title: string;
  text?: string;
}

export interface ScrollVideoProps {
  sources: { portrait?: string; landscape: string };
  /** Images de repli (obligatoires) : première image de chaque version de la vidéo, légères, au même cadrage. */
  posters: { portrait: string; landscape: string };
  /** Nom de la section pour les lecteurs d'écran. */
  label: string;
  beats: readonly ScrollVideoBeat[];
  /** Hauteur de la section en hauteurs d'écran : plus c'est grand, plus la vidéo avance lentement. */
  lengthVh?: number;
}

type Mode = 'static' | 'scrub';

export function ScrollVideo({ sources, posters, label, beats, lengthVh = 400 }: ScrollVideoProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mode, setMode] = useState<Mode>('static');
  const [src, setSrc] = useState<string | null>(null);
  const [posterSrc, setPosterSrc] = useState(posters.landscape);
  const [active, setActive] = useState(-1);

  const { portrait, landscape } = sources;

  // 1. Choix du mode, une fois la page affichée.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const isPortrait = window.matchMedia('(max-aspect-ratio: 1/1)').matches;
    setSrc(pickSource(isPortrait, { portrait, landscape }));
    setPosterSrc(isPortrait ? posters.portrait : posters.landscape);
    setMode('scrub');
  }, [portrait, landscape, posters.portrait, posters.landscape]);

  // 2. Défilement → temps de la vidéo.
  useEffect(() => {
    if (mode !== 'scrub') return;
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video) return;

    const starts = beats.map((beat) => beat.at);
    let duration = 0;
    let target = 0;
    let current = 0;
    let frame = 0;
    let visible = false;
    let lastActive = -1;
    let primed = false;

    const update = () => {
      const rect = section.getBoundingClientRect();
      const progress = sectionProgress(rect.top, rect.height, window.innerHeight);
      target = timeForProgress(progress, duration);
      const index = activeBeatIndex(progress, starts);
      if (index !== lastActive) {
        lastActive = index;
        setActive(index);
      }
    };

    const readDuration = () => {
      duration = Number.isFinite(video.duration) ? video.duration : 0;
      update();
    };

    const tick = () => {
      frame = 0;
      current = smoothTime(current, target, duration);
      if (Math.abs(video.currentTime - current) > 0.001) video.currentTime = current;
      if (visible) frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame === 0) frame = window.requestAnimationFrame(tick);
    };

    // iOS n'affiche pas toujours une image tant que la vidéo n'a pas été lue une fois (muette, donc autorisée).
    const prime = () => {
      if (primed) return;
      primed = true;
      void video
        .play()
        .then(() => video.pause())
        .catch(() => {
          /* lecture refusée : le défilement seul fait avancer l'image */
        });
    };

    const onScroll = () => {
      update();
      prime();
      if (visible) start();
    };

    const onError = () => setMode('static');

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) {
          update();
          start();
        }
      },
      { rootMargin: '10% 0px' },
    );
    observer.observe(section);

    video.addEventListener('loadedmetadata', readDuration);
    video.addEventListener('error', onError);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    if (video.readyState >= 1) readDuration();
    else update();

    return () => {
      observer.disconnect();
      video.removeEventListener('loadedmetadata', readDuration);
      video.removeEventListener('error', onError);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', update);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [mode, beats]);

  return (
    <section
      ref={sectionRef}
      className="cf-scrollvideo"
      data-mode={mode}
      aria-label={label}
      style={mode === 'scrub' ? { height: `${lengthVh}vh` } : undefined}
    >
      <div className="cf-scrollvideo__stage">
        <div className="cf-scrollvideo__media" aria-hidden="true">
          {mode === 'scrub' && src ? (
            <video
              ref={videoRef}
              className="cf-scrollvideo__video"
              src={src}
              poster={posterSrc}
              muted
              playsInline
              preload="auto"
              tabIndex={-1}
            />
          ) : (
            // Rendu serveur / sans JavaScript : image plein écran, au bon cadrage (portrait sur un écran plus haut que large).
            <picture>
              <source media="(max-aspect-ratio: 1/1)" srcSet={posters.portrait} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="cf-scrollvideo__poster" src={posters.landscape} alt="" decoding="async" fetchPriority="low" />
            </picture>
          )}
        </div>
        <div className="cf-scrollvideo__veil" aria-hidden="true" />
        <ol className="cf-scrollvideo__beats">
          {beats.map((beat, index) => (
            <li
              key={beat.title}
              className="cf-scrollvideo__beat"
              data-active={mode === 'scrub' ? String(index === active) : undefined}
            >
              <div className="cf-scrollvideo__head">
                <h3 className="cf-scrollvideo__title">{beat.title}</h3>
              </div>
              {beat.text ? <p className="cf-scrollvideo__text">{beat.text}</p> : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
