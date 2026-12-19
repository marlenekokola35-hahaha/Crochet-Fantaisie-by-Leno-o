'use client';

import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';
import { LOADER_DONE_EVENT, LOADER_EXIT_EVENT, LOADER_PHOTOS, LOADER_ROTATIONS, LOADER_TIMING, hasSeenIntro, markIntroSeen, skipScript } from '@/lib/shop/loader';
import { prefersReducedMotion } from '@/lib/shop/motion';

interface FirstLoadLoaderProps {
  /** Petite ligne en bas de l'écran (13 déc. 2026 : le nom « Crochet Fantaisie » n'est plus écrit en grand dans le loader). */
  kicker: string;
  /** Logo posé sur la carte du dessus (WebP à fond transparent). */
  logoSrc: string;
}

/**
 * Loader de la première visite : « loadoor.html » (cartes qui s'ouvrent en s'agrandissant, petite ligne qui apparaît), puis le rideau remonte et laisse voir la page.
 * Depuis le 13 déc. 2026 le nom de la marque n'est plus écrit en grand, lettre par lettre : seules les cartes et la petite ligne restent.
 *
 * - Après lui, la transition de page (PageTransition) ouvre le site : elle attend l'événement `cf:loader-exit`.
 * - À sa fin il lance `cf:loader-done` : le son d'ambiance attend ce signal pour démarrer (voir SoundToggle).
 * - Une seule fois par session (clé `cf-intro-seen`) : un script en ligne placé AVANT le loader le masque tout de suite aux visites suivantes.
 * - « Réduire les animations » : pas de loader du tout (règle CSS, aucun JavaScript nécessaire).
 * - Sans JavaScript, ou si l'animation ne démarre pas : le loader disparaît tout seul au bout de 6 s (animation CSS de secours).
 * - Le contenu de la page est dans le HTML dès le départ (référencement, lecteurs d'écran) : le loader est un simple calque, `aria-hidden`.
 */
export function FirstLoadLoader({ kicker, logoSrc }: FirstLoadLoaderProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const storage = typeof window === 'undefined' ? null : window.sessionStorage;
    if (hasSeenIntro(storage) || prefersReducedMotion()) {
      root.style.display = 'none';
      markIntroSeen(storage);
      return undefined;
    }

    const cards = root.querySelectorAll<HTMLElement>('.cf-loader__card');
    const meta = root.querySelectorAll<HTMLElement>('.cf-loader__kicker');
    let finished = false;
    let announced = false;

    // La transition d'ouverture attend ce signal (une seule fois) : elle est déjà posée derrière le loader.
    const announceExit = () => {
      if (announced) return;
      announced = true;
      window.dispatchEvent(new CustomEvent(LOADER_EXIT_EVENT));
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      root.style.display = 'none';
      markIntroSeen(storage);
      announceExit();
      // Le loader a disparu : le son d'ambiance (SoundToggle) peut démarrer maintenant, pas avant.
      window.dispatchEvent(new CustomEvent(LOADER_DONE_EVENT));
    };

    const context = gsap.context(() => {
      gsap.set(meta, { autoAlpha: 0, y: 12 });
      gsap.set(cards, {
        autoAlpha: 1,
        scale: 0,
        clipPath: 'polygon(20% 20%, 80% 20%, 80% 80%, 20% 80%)',
        rotate: (index: number) => LOADER_ROTATIONS[index % LOADER_ROTATIONS.length] ?? 0,
      });

      const t = LOADER_TIMING;
      const tl = gsap.timeline({ onComplete: finish });
      tl.to(cards, { scale: 1, clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', duration: t.cardDuration, ease: 'power4.inOut', stagger: t.cardStagger })
        .to(meta, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, `-=${t.charOverlap}`)
        .to(root, { yPercent: -100, duration: t.exitDuration, ease: 'power4.inOut' }, `+=${t.hold + 0.5}`)
        // Le rideau n'a plus que 0,3 s à monter : les traits de la transition commencent déjà à s'ouvrir derrière lui.
        .call(announceExit, undefined, '-=0.3');
    }, root);

    return () => {
      context.revert();
    };
  }, []);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: skipScript() }} />
      <noscript>
        <style>{'.cf-loader{display:none!important}'}</style>
      </noscript>
      <div ref={rootRef} className="cf-loader" aria-hidden="true">
        <div className="cf-loader__cards">
          <div className="cf-loader__card cf-loader__card--gold" />
          {LOADER_PHOTOS.map((src) => (
            <div key={src} className="cf-loader__card cf-loader__card--photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" width={600} height={800} decoding="async" />
            </div>
          ))}
          <div className="cf-loader__card cf-loader__card--green-deep">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} alt="" width={640} height={427} decoding="async" />
          </div>
        </div>
        <div className="cf-loader__header">
          <p className="cf-loader__kicker">{kicker}</p>
        </div>
      </div>
    </>
  );
}
