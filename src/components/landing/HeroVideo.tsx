'use client';

import { useEffect, useRef } from 'react';
import { cld } from '@/lib/cloudinary-static';

/** Vidéo de fond du héros : WebM servi par Cloudinary, repli sur le fichier du site tant que `npm run media:sync` n'est pas fait. */
export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    const portrait = window.matchMedia('(orientation: portrait)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let local = false;
    const load = () => {
      const path = portrait.matches ? '/video/hero-mobile.webm' : '/video/hero-pc.webm';
      video.muted = true;
      video.src = local ? path : cld(path).replace('f_auto,', 'f_webm,');
      if (!reduced) void video.play().catch(() => {});
    };
    const fallback = () => {
      if (local) return;
      local = true;
      load();
    };
    const change = () => { local = false; load(); };
    video.addEventListener('error', fallback);
    portrait.addEventListener('change', change);
    load();
    return () => {
      video.removeEventListener('error', fallback);
      portrait.removeEventListener('change', change);
    };
  }, []);
  return <video ref={ref} className="hero-video" muted loop playsInline preload="auto" />;
}
