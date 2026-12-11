'use client';

import { useEffect, useRef, useState } from 'react';
import { trackScene } from '@/lib/analytics/client';
import { cld } from '@/lib/cloudinary-static';
import { activeBeatIndex, sectionProgress } from '@/lib/scroll-video';
import { SwashTitle } from '@/components/shop/SwashText';

export interface ScrollVideoBeat {
  /** Début de la légende, en fraction du défilement de la section (0 → 1). */
  at: number;
  title: string;
  text: string;
}

export interface ScrollVideoProps {
  /**
   * Séquence d'images (scripts/extract-scroll-frames.sh) : chemin local `{path}/{portrait,landscape}/0001.webp…` et nombre d'images par
   * format. Servie par Cloudinary (`cld`) dès que NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME est renseignée, après `npm run media:sync`.
   */
  frames: { path: string; counts: Record<Kind, number> };
  posters: { portrait: string; landscape: string };
  label: string;
  beats: readonly ScrollVideoBeat[];
  /** Hauteur de la section en mode animé, en hauteurs d'écran. */
  lengthVh?: number;
}

type Mode = 'static' | 'scrub';
export type Kind = 'portrait' | 'landscape';

const DEFAULT_COUNT = 120;
const MAX_PARALLEL = 6;
const MAX_CANVAS_SIDE = 1920;
const SMOOTHING = 0.18;
const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const framePath = (base: string, kind: Kind, index: number) => `${base}/${kind}/${String(index + 1).padStart(4, '0')}.webp`;

/**
 * Scène « atelier » pilotée par le défilement, en SÉQUENCE D'IMAGES (même technique que Meëra, ScrollUnboxing) : la vidéo a été découpée
 * image par image (scripts/extract-scroll-frames.sh). Une vidéo qu'on fait avancer au scroll doit être téléchargée en entier et saute
 * mal d'un instant à l'autre ; ici chaque image s'affiche dès qu'elle arrive, la plus proche de la position d'abord, et l'image chargée
 * la plus proche sert en attendant. Portrait sur écran haut, paysage sur écran large.
 * Images servies par Cloudinary quand il est configuré (f_auto, q_auto : AVIF ou WebP selon le navigateur) ; si la première image n'y est
 * pas (synchro pas encore faite), la séquence repart des fichiers du site.
 * - Avant le JavaScript, mouvement réduit, ou première image introuvable : image fixe et légendes en liste (`data-mode="static"`).
 * - Sinon : scène collée (sticky) dessinée dans un canvas, une légende à la fois (`data-mode="scrub"`).
 */
export function ScrollVideo({ frames, posters, label, beats, lengthVh = 450 }: ScrollVideoProps) {
  const basePath = frames.path;
  const portraitCount = frames.counts.portrait;
  const landscapeCount = frames.counts.landscape;
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<Mode>('static');
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setMode('scrub');
  }, []);

  useEffect(() => {
    if (mode !== 'scrub') return;
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!section || !canvas || !context) return;

    const portraitQuery = window.matchMedia('(max-aspect-ratio: 1/1)');
    const starts = beats.map((beat) => beat.at);
    const reached = { start: false, half: false, end: false };
    let kind: Kind = portraitQuery.matches ? 'portrait' : 'landscape';
    let count = DEFAULT_COUNT;
    let remote = true; // Cloudinary d'abord (si configuré), puis les fichiers du site
    let images: Array<HTMLImageElement | undefined> = [];
    let requested = new Set<number>();
    let inflight = 0;
    let generation = 0;
    let alive = true;
    let visible = true;
    let target = 0;
    let current = 0;
    let shown = -1;
    let raf = 0;
    let lastActive = -1;

    const indexAt = (progress: number) => Math.round(clamp01(progress) * (count - 1));

    const nearestLoaded = (index: number): number => {
      for (let distance = 0; distance < count; distance += 1) {
        if (images[index - distance]) return index - distance;
        if (images[index + distance]) return index + distance;
      }
      return -1;
    };

    const draw = (index: number) => {
      const found = nearestLoaded(index);
      const image = found >= 0 ? images[found] : undefined;
      if (!image || canvas.width === 0 || canvas.height === 0) return;
      // « cover » : l'image remplit le canvas, rognée au centre (un peu plus haut que le centre, comme l'image fixe).
      const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) * 0.4, width, height);
      shown = found === index ? index : -1;
    };

    const pump = (token: number) => {
      while (alive && token === generation && inflight < MAX_PARALLEL) {
        const wanted = indexAt(target);
        let next = requested.has(0) ? -1 : 0;
        for (let distance = 0; next < 0 && distance < count; distance += 1) {
          if (wanted + distance < count && !requested.has(wanted + distance)) next = wanted + distance;
          else if (wanted - distance >= 0 && !requested.has(wanted - distance)) next = wanted - distance;
        }
        if (next < 0) return;
        load(next, token);
      }
    };

    const load = (index: number, token: number) => {
      requested.add(index);
      inflight += 1;
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        inflight -= 1;
        if (!alive || token !== generation) return;
        images[index] = image;
        if (index === 0) setReady(true);
        draw(indexAt(current));
        pump(token);
      };
      image.onerror = () => {
        inflight -= 1;
        if (!alive || token !== generation) return;
        if (index === 0) {
          const local = framePath(basePath, kind, 0);
          if (remote && cld(local) !== local) {
            remote = false; // pas (encore) chez Cloudinary : on repart des fichiers du site
            restart();
          } else setMode('static'); // séquence absente : on garde l'image fixe et les légendes en liste
        } else pump(token);
      };
      const local = framePath(basePath, kind, index);
      image.src = remote ? cld(local) : local;
    };

    const restart = () => {
      generation += 1;
      images = [];
      requested = new Set();
      inflight = 0;
      shown = -1;
      const declared = kind === 'portrait' ? portraitCount : landscapeCount;
      count = declared > 1 ? declared : DEFAULT_COUNT;
      pump(generation);
    };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2, MAX_CANVAS_SIDE / Math.max(1, box.width, box.height));
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      shown = -1;
      draw(indexAt(current));
    };

    const update = () => {
      const rect = section.getBoundingClientRect();
      target = sectionProgress(rect.top, rect.height, window.innerHeight);
      const index = activeBeatIndex(target, starts);
      if (index !== lastActive) {
        lastActive = index;
        setActive(index);
      }
      // Avancement mesuré (anonyme, avec consentement) : départ, mi-parcours, fin ; une seule fois par chargement de page (lot G).
      if (!reached.start && target > 0.05) {
        reached.start = true;
        trackScene('atelier_start');
      }
      if (!reached.half && target >= 0.5) {
        reached.half = true;
        trackScene('atelier_half');
      }
      if (!reached.end && target >= 0.95) {
        reached.end = true;
        trackScene('atelier_end');
      }
    };

    const tick = () => {
      raf = 0;
      current += (target - current) * SMOOTHING;
      if (Math.abs(target - current) < 0.0005) current = target;
      const index = indexAt(current);
      if (index !== shown) draw(index);
      if (visible && current !== target) raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (raf === 0) raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      update();
      pump(generation);
      if (visible) kick();
    };
    const onResize = () => {
      resize();
      onScroll();
    };
    const onOrientation = () => {
      const next: Kind = portraitQuery.matches ? 'portrait' : 'landscape';
      if (next === kind) return;
      kind = next;
      setReady(false);
      restart();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) onScroll();
    });
    observer.observe(section);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    portraitQuery.addEventListener('change', onOrientation);

    resize();
    update();
    current = target;
    restart();
    kick();

    return () => {
      alive = false;
      generation += 1;
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      portraitQuery.removeEventListener('change', onOrientation);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mode, beats, basePath, portraitCount, landscapeCount]);

  return (
    <section ref={sectionRef} className="cf-scrollvideo" data-mode={mode} aria-label={label} style={mode === 'scrub' ? { height: `${lengthVh}vh` } : undefined}>
      <div className="cf-scrollvideo__stage">
        <div className="cf-scrollvideo__media" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet={posters.portrait} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="cf-scrollvideo__poster" src={posters.landscape} alt="" />
          </picture>
          {mode === 'scrub' && <canvas ref={canvasRef} className="cf-scrollvideo__canvas" data-ready={ready ? 'true' : 'false'} />}
        </div>
        <div className="cf-scrollvideo__veil" aria-hidden="true" />
        <ol className="cf-scrollvideo__beats">
          {beats.map((beat, index) => (
            <li key={beat.title} className="cf-scrollvideo__beat" data-active={index === active ? 'true' : 'false'}>
              <h3 className="cf-scrollvideo__title">
                <SwashTitle text={beat.title} />
              </h3>
              <p className="cf-scrollvideo__text">{beat.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
