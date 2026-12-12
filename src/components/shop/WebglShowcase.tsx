'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { SHOWCASE_MIN_WEBGL, type ShowcaseItem } from '@/lib/shop/showcase';
import { prefersReducedMotion } from '@/lib/shop/motion';
import '@/styles/webgl-carousel.css';

interface WebglShowcaseProps {
  items: readonly ShowcaseItem[];
  /** Nom du carrousel pour les lecteurs d'écran. */
  label: string;
  /** Affiché à la place du carrousel si WebGL2 est indisponible (par défaut : la liste de cartes). */
  fallback?: ReactNode;
  /** Pas de défilement automatique (par défaut : automatique, sauf « réduire les animations »). */
  autoplay?: boolean;
  className?: string;
}

/**
 * Photos des robes en carrousel WebGL (webgl_pproooo-1.html) : chaque touche sur une carte ouvre la fiche de CETTE robe (/robe/<slug>).
 *
 * - Une liste de vrais liens est toujours dans la page (référencement, lecteurs d'écran, clavier). Le carrousel « clique » sur le lien de la carte
 *   touchée : la navigation passe donc par la transition de page et par l'analytique, comme n'importe quel lien.
 * - Sans WebGL2, ou avec moins de 3 robes : la liste devient la grille visible (ou `fallback`).
 * - Sans JavaScript : la grille est visible (règle `<noscript>`).
 * - La molette ne sert qu'au geste horizontal : le défilement vertical de la page n'est jamais capturé.
 * - Le moteur est chargé à la demande, et tout est libéré (boucle, écouteurs, contexte WebGL) quand le composant disparaît.
 */
export function WebglShowcase({ items, label, fallback, autoplay = true, className = '' }: WebglShowcaseProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const enough = items.length >= SHOWCASE_MIN_WEBGL;
  const [mode, setMode] = useState<'webgl' | 'fallback'>(enough ? 'webgl' : 'fallback');

  useEffect(() => {
    const host = hostRef.current;
    if (!enough || !host) return undefined;
    let handle: { destroy: () => void } | null = null;
    let cancelled = false;

    void import('@/lib/webgl/flex-carousel')
      .then(({ createFlexCarousel }) => {
        if (cancelled) return;
        const created = createFlexCarousel(host, {
          items: items.map((item) => ({ src: item.src, alt: item.alt, title: item.title, ...(item.subtitle ? { subtitle: item.subtitle } : {}) })),
          preset: 'liquid',
          intro: 'rise',
          label,
          autoplay: autoplay && !prefersReducedMotion(),
          interval: 3,
          captureWheel: false,
          focusOnClick: false,
          selectOnAnyClick: true,
          onSelect: (index: number) => {
            // Un vrai clic sur le lien de la robe : transition de page, analytique et navigation Next, sans code en double.
            listRef.current?.querySelectorAll<HTMLAnchorElement>('a')[index]?.click();
          },
        });
        if (created) handle = created;
        else setMode('fallback');
      })
      .catch(() => {
        if (!cancelled) setMode('fallback');
      });

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [enough, items, label, autoplay]);

  const showFallbackNode = mode === 'fallback' && fallback;

  return (
    <>
      <section className={`cf-showcase ${className}`.trim()} data-mode={mode} aria-label={label}>
        <div ref={hostRef} className="cf-showcase__stage" />
        {showFallbackNode ? <div className="cf-showcase__fallback">{fallback}</div> : null}
        <ul ref={listRef} className="cf-showcase__list" {...(showFallbackNode ? { hidden: true } : {})}>
          {items.map((item) => (
            <li key={item.href}>
              <a href={item.href} data-track="carousel_dress" tabIndex={mode === 'webgl' ? -1 : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt={item.alt} width={720} height={900} loading="lazy" decoding="async" />
                <span className="cf-showcase__name">{item.title}</span>
                {item.subtitle ? <span className="cf-showcase__meta">{item.subtitle}</span> : null}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <noscript>
        <style>{'.cf-showcase__stage{display:none!important}.cf-showcase__list{position:static!important;width:auto!important;height:auto!important;clip:auto!important;overflow:visible!important}'}</style>
      </noscript>
    </>
  );
}
