'use client';

import { useEffect, useRef, useState } from 'react';
import { cld } from '@/lib/cloudinary-static';

const VIDEO = '/video/processus.webm';
const POSTER = '/video/processus-poster.webp';

/**
 * Vidéo du bloc « Processus » (14 déc. 2026) : WebM servi par Cloudinary (`f_webm`), repli sur le fichier du site tant que
 * `npm run media:sync` n'est pas fait (même principe que `HeroVideo`). Muette, en boucle, décorative : elle ne joue que lorsqu'elle est
 * à l'écran (économie de batterie et de données) et reste sur son affiche si le visiteur a demandé « réduire les animations ».
 */
export function ProcessVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  /** Vrai quand la vidéo est à l'écran et que l'animation est permise. */
  const wanted = useRef(false);
  const [src, setSrc] = useState(() => cld(VIDEO).replace('f_auto,', 'f_webm,'));

  const play = () => {
    const video = ref.current;
    if (video && wanted.current) void video.play().catch(() => {});
  };

  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    video.muted = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const watch = new IntersectionObserver(
      ([entry]) => {
        wanted.current = Boolean(entry?.isIntersecting) && !reduced;
        if (wanted.current) play();
        else video.pause();
      },
      { threshold: 0.25 },
    );
    watch.observe(video);
    return () => watch.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="proc__video"
      src={src}
      poster={cld(POSTER, { width: 1280 })}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
      onLoadedData={play}
      onError={() => setSrc(VIDEO)}
    />
  );
}
