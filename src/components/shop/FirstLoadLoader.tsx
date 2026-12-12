'use client';

import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';
import { LOADER_PHOTOS, LOADER_ROTATIONS, LOADER_TIMING, hasSeenIntro, markIntroSeen, skipScript, splitTitle } from '@/lib/shop/loader';
import { prefersReducedMotion } from '@/lib/shop/motion';

interface FirstLoadLoaderProps {
  /** Nom de la marque, écrit en grand lettre par lettre. */
  storeName: string;
  /** Petite ligne au-dessus du nom. */
  kicker: string;
  /** Logo posé sur la carte du dessus (WebP à fond transparent). */
  logoSrc: string;
}

/**
 * Loader de la première visite : « loadoor.html » (cartes qui s'ouvrent en s'agrandissant, nom qui monte lettre par lettre),
 * puis le rideau remonte et laisse voir la page.
 *
 * - Une seule fois par session (clé `cf-intro-seen`) : un script en ligne placé AVANT le loader le masque tout de suite aux visites suivantes.
 * - « Réduire les animations » : pas de loader du tout (règle CSS, aucun JavaScript nécessaire).
 * - Sans JavaScript, ou si l'animation ne démarre pas : le loader disparaît tout seul au bout de 6 s (animation CSS de secours).
 * - Le contenu de la page est dans le HTML dès le départ (référencement, lecteurs d'écran) : le loader est un simple calque, `aria-hidden`.
 */
export function FirstLoadLoader({ storeName, kicker, logoSrc }: FirstLoadLoaderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const words = splitTitle(storeName);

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
    const chars = root.querySelectorAll<HTMLElement>('.cf-loader__char');
    const meta = root.querySelectorAll<HTMLElement>('.cf-loader__kicker');
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      root.style.display = 'none';
      markIntroSeen(storage);
    };

    const context = gsap.context(() => {
      gsap.set(chars, { yPercent: 110 });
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
        .to(chars, { yPercent: 0, duration: t.charDuration, ease: 'expo.inOut', stagger: { each: t.charStagger, from: 'random' } }, `-=${t.charOverlap}`)
        .to(meta, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, '<0.2')
        .to(root, { yPercent: -100, duration: t.exitDuration, ease: 'power4.inOut' }, `+=${t.hold}`);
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
          <p className="cf-loader__title">
            {words.map((letters, wordIndex) => (
              <span key={`${letters.join('')}-${wordIndex}`} className="cf-loader__word">
                {letters.map((letter, letterIndex) => (
                  <span key={`${letter}-${letterIndex}`} className="cf-loader__mask">
                    <span className="cf-loader__char">{letter}</span>
                  </span>
                ))}
              </span>
            ))}
          </p>
        </div>
      </div>
    </>
  );
}
