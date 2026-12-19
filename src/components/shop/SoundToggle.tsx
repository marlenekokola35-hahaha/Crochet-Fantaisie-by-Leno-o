'use client';

import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { cld } from '@/lib/cloudinary-static';
import { whenLoaderDone } from '@/lib/shop/loader';
import { SOUND_STORAGE_KEY, announceSoundChange } from '@/lib/shop/sound';

/** Chemin local du son (public/audio) : lu depuis Cloudinary une fois `npm run media:sync` fait, sinon depuis le site lui-même. */
const SRC = '/audio/ambiance-glamour.mp3';
/** Mémoire du choix du visiteur : « on » ou « off » (partagée avec les petits sons de l'interface, voir lib/shop/sound.ts). */
const KEY = SOUND_STORAGE_KEY;
/** Volume de fond (le fichier est déjà masterisé doux, ≈ -22 LUFS). Ignoré par iPhone et iPad, qui imposent le volume de l'appareil. */
const VOLUME = 0.75;
const FADE_IN = 2.4;
const FADE_OUT = 0.7;

/** Cloudinary sert le MP3 d'origine, sans transformation (f_auto ne concerne que les images et les vidéos). */
const remoteSrc = () => {
  const url = cld(SRC);
  return url.startsWith('https://') ? `${url.replace('/f_auto,q_auto/', '/')}.mp3` : url;
};

const read = (): string | null => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const write = (value: 'on' | 'off') => {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    /* navigation privée : le choix ne sera pas retenu, le bouton marche quand même */
  }
};

/**
 * Ambiance sonore glamour (15 déc. 2026) : boucle de piano électrique, vibraphone et cordes (musique originale, ≈ 53 s), avec un bouton « Activer le son » / « Couper le son ».
 *  - Silence par défaut : les navigateurs interdisent le son sans geste du visiteur, et une musique imposée ferait fuir. Le visiteur l'active d'un appui.
 *  - Son qui monte et descend en douceur (fondu). Le choix est retenu : au retour, la musique reprend dès le premier toucher ou clic.
 *  - Le bouton est dans la mise en page du site : la musique continue d'une page à l'autre sans coupure.
 *  - Elle s'arrête quand l'onglet passe en arrière-plan, et reprend au retour.
 *  - Elle ne démarre jamais pendant le loader (19 déc. 2026) : un choix mémorisé attend la fin du loader (`whenLoaderDone`), puis la musique monte en fondu.
 *  - Le fichier n'est téléchargé qu'à la première activation. Styles : `sound.css`.
 */
export function SoundToggle() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<gsap.core.Tween | null>(null);
  const wantedRef = useRef(false);
  const usedFallback = useRef(false);
  /** Le loader est terminé (ou n'a pas lieu) : la musique peut démarrer toute seule. Avant, seul un geste explicite du visiteur la lance. */
  const loaderDoneRef = useRef(false);
  const [wanted, setWanted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hint, setHint] = useState(false);

  const element = (): HTMLAudioElement => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.addEventListener('playing', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('error', () => {
      // Cloudinary indisponible ou son pas encore envoyé : on retombe sur le fichier du site, une seule fois.
      if (usedFallback.current) return;
      usedFallback.current = true;
      audio.src = SRC;
      if (wantedRef.current) void audio.play().catch(() => {});
    });
    audio.src = remoteSrc();
    audioRef.current = audio;
    return audio;
  };

  /** Lance la musique. `play()` part tout de suite, dans le geste du visiteur (obligatoire sur iPhone). Renvoie faux si le navigateur refuse. */
  const start = async (): Promise<boolean> => {
    const audio = element();
    fade.current?.kill();
    try {
      await audio.play();
    } catch {
      return false;
    }
    if (!wantedRef.current) return true; // le visiteur a recoupé entre-temps
    fade.current = gsap.to(audio, { volume: VOLUME, duration: FADE_IN, ease: 'power1.inOut' });
    return true;
  };

  const stop = () => {
    const audio = audioRef.current;
    if (!audio) return;
    fade.current?.kill();
    fade.current = gsap.to(audio, { volume: 0, duration: FADE_OUT, ease: 'power1.out', onComplete: () => audio.pause() });
  };

  const choose = (next: boolean) => {
    wantedRef.current = next;
    setWanted(next);
    write(next ? 'on' : 'off');
    announceSoundChange(next); // les petits sons (boutons, accordéons) suivent le même choix
    if (next) void start();
    else stop();
  };

  useEffect(() => {
    const saved = read();
    if (saved === null) setHint(true); // jamais choisi : petit rappel discret sur le bouton
    const cleanups: Array<() => void> = [];

    // Le bouton reflète tout de suite le choix mémorisé, mais la musique n'est lancée qu'une fois le loader terminé.
    if (saved === 'on') {
      wantedRef.current = true;
      setWanted(true);
    }
    cleanups.push(
      whenLoaderDone(() => {
        loaderDoneRef.current = true;
        if (!wantedRef.current) return;
        // Retour d'un visiteur qui avait activé le son : on essaie dès la fin du loader ; sans geste préalable le navigateur refuse, on reprend au premier toucher.
        void start().then((ok) => {
          if (ok || !wantedRef.current) return;
          const resume = () => {
            if (wantedRef.current) void start();
          };
          const events = ['pointerdown', 'keydown', 'touchend'] as const;
          events.forEach((name) => window.addEventListener(name, resume, { once: true, passive: true }));
          cleanups.push(() => events.forEach((name) => window.removeEventListener(name, resume)));
        });
      }),
    );

    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio || !wantedRef.current) return;
      if (document.hidden) audio.pause();
      else if (loaderDoneRef.current) void start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cleanups.forEach((fn) => fn());
      fade.current?.kill();
      audioRef.current?.pause();
    };
    // Une seule fois au chargement : start / stop ne dépendent que de refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = wanted ? 'Couper le son' : 'Activer le son';
  return (
    <button
      type="button"
      className={`sound-toggle${wanted ? ' is-on' : ''}${playing ? ' is-playing' : ''}${hint && !wanted ? ' is-hint' : ''}`}
      aria-pressed={wanted}
      data-no-ui-sound
      aria-label={label}
      title={label}
      onClick={() => choose(!wanted)}
    >
      <svg className="sound-toggle__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <rect className="sound-toggle__bar sound-toggle__bar--1" x="4" y="6" width="3" height="12" rx="1.5" />
        <rect className="sound-toggle__bar sound-toggle__bar--2" x="10.5" y="3" width="3" height="18" rx="1.5" />
        <rect className="sound-toggle__bar sound-toggle__bar--3" x="17" y="8" width="3" height="8" rx="1.5" />
        <path className="sound-toggle__slash" d="M3.5 20.5 20.5 3.5" />
      </svg>
    </button>
  );
}
