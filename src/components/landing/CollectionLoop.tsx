'use client';

import { gsap } from 'gsap';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DressCardView } from '@/components/shop/DressTile';
import { SwashTitle } from '@/components/shop/SwashText';
import { DressSlider } from './DressSlider';
import { COLLECTIONS_SECTION } from '@/content/purchase';
import { COLLECTION_PATH, collectionPath } from '@/lib/constants/routes';
import { computeLoopLayout, wrap } from '@/lib/shop/collection-loop';
import { GARMENTS, GARMENT_LABEL, type Garment } from '@/lib/shop/garment';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';

interface Tab {
  key: string;
  slug: string | null;
  name: string;
  imageUrl: string | null;
}

/** Onglets de la section : les collections qui ont des robes, puis les robes sans collection (aucune n'est oubliée). */
function buildTabs(collections: readonly CollectionCardData[], dresses: readonly DressCardData[]): Tab[] {
  const tabs: Tab[] = collections.filter((c) => dresses.some((d) => d.category?.slug === c.slug)).map((c) => ({ key: c.id, slug: c.slug, name: c.name, imageUrl: c.imageUrl }));
  if (dresses.some((d) => !tabs.some((t) => t.slug === d.category?.slug))) tabs.push({ key: 'autres', slug: null, name: tabs.length > 0 ? 'Autres pièces' : 'La collection', imageUrl: null });
  return tabs;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Section « Collections » de l'accueil (v0.47) : les cartes des robes d'une collection dans une grille qu'on fait glisser sans fin (chaque robe n'y est
 * qu'une fois), l'image de la collection fixe au milieu (ordinateur ; flèches ou balayage pour changer), et en bas les collections puis les types de pièce.
 * Un balayage horizontal sur la photo d'une carte change de photo ; tout autre geste fait glisser la grille. La molette fait toujours défiler la page.
 */
export function CollectionLoop({ collections, dresses }: { collections: readonly CollectionCardData[]; dresses: readonly DressCardData[] }) {
  const cursor = useRef<HTMLDivElement>(null);
  const tabs = useMemo(() => buildTabs(collections, dresses), [collections, dresses]);
  const [index, setIndex] = useState(0);
  const [garment, setGarment] = useState<Garment | ''>('');
  const [view, setView] = useState<'drag' | 'slider'>('drag');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const section = useRef<HTMLDivElement>(null);
  const tiles = useRef<Array<HTMLLIElement | null>>([]);
  const offset = useRef({ x: 0, y: 0 });
  const animateIn = useRef(false);
  const busy = useRef(false);

  const position = Math.min(index, Math.max(tabs.length - 1, 0));
  const tab = tabs[position];
  const inTab = useMemo(() => dresses.filter((d) => (tab?.slug ? d.category?.slug === tab.slug : !tabs.some((t) => t.slug !== null && t.slug === d.category?.slug))), [dresses, tab, tabs]);
  const shown = useMemo(() => inTab.filter((d) => !garment || (d.garment ?? 'DRESS') === garment), [inTab, garment]);
  const layout = useMemo(() => (size ? computeLoopLayout(shown.length, size.width, size.height) : null), [shown.length, size]);

  const place = useCallback(() => {
    if (!layout) return;
    layout.cells.forEach((cell, i) => {
      const tile = tiles.current[i];
      if (!tile) return;
      const x = wrap(cell.x + offset.current.x, -layout.tileWidth, layout.width - layout.tileWidth);
      const y = wrap(cell.y + offset.current.y, -layout.tileHeight, layout.height - layout.tileHeight);
      tile.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
  }, [layout]);

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const measure = () => {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      if (!width) return;
      // La barre d'adresse d'un téléphone change un peu la hauteur en défilant : la grille n'est pas recalculée pour si peu.
      setSize((previous) => (previous && previous.width === width && Math.abs(previous.height - height) < 120 ? previous : { width, height }));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => place(), [place, shown]);

  useEffect(() => {
    if (view === 'drag') window.dispatchEvent(new Event('resize'));
  }, [view]);

  useEffect(() => {
    if (!animateIn.current) return;
    animateIn.current = false;
    const cards = section.current?.querySelectorAll('.cl-loop__card');
    if (cards && cards.length > 0) gsap.fromTo(cards, { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: { each: 0.05, from: 'random' }, ease: 'back.out(1.4)' });
  }, [position, garment]);

  // Pastille « Maintien » qui suit la souris.
  useEffect(() => {
    const element = section.current;
    const dot = cursor.current;
    if (!element || !dot || !window.matchMedia('(pointer: fine)').matches) return;
    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      dot.style.translate = `${event.clientX - box.left}px ${event.clientY - box.top}px`;
      const label = dot.firstElementChild!;
      label.textContent = (event.target as Element).closest('.cl-loop__tile') ? 'Voir' : 'Maintien';
      dot.classList.toggle('is-on', !(event.target as Element).closest('button, a:not(.dc__slides)'));
    };
    const leave = () => dot.classList.remove('is-on');
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerover', move);
    element.addEventListener('pointerleave', leave);
    return () => {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerover', move);
      element.removeEventListener('pointerleave', leave);
    };
  }, []);

  // Boucle oblique : la grille monte en continu, en penchant tour à tour à droite puis à gauche. En pause au survol d'une carte, au maintien et au clavier.
  useEffect(() => {
    const element = section.current;
    if (!element || reducedMotion()) return;
    let visible = false;
    let hover = false;
    let press = false;
    let focus = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
    });
    observer.observe(element);
    const tick = (time: number, delta: number) => {
      if (!visible || hover || press || focus || busy.current) return;
      offset.current.x += Math.cos(time / 5) * delta * 0.035;
      offset.current.y -= delta * 0.025;
      place();
    };
    const over = (event: PointerEvent) => {
      hover = event.pointerType === 'mouse' && Boolean((event.target as Element).closest('.cl-loop__tile'));
    };
    const leave = () => {
      hover = false;
    };
    const down = () => {
      press = true;
    };
    const up = () => {
      press = false;
    };
    const focusIn = (event: FocusEvent) => {
      focus = (event.target as Element).matches(':focus-visible');
    };
    const focusOut = () => {
      focus = false;
    };
    gsap.ticker.add(tick);
    element.addEventListener('pointerover', over);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('pointerdown', down);
    element.addEventListener('focusin', focusIn);
    element.addEventListener('focusout', focusOut);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
      element.removeEventListener('pointerover', over);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('focusin', focusIn);
      element.removeEventListener('focusout', focusOut);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [place]);

  // Glisser la grille (souris et doigt), avec élan au relâché.
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    let last: { x: number; y: number; t: number } | null = null;
    let origin = { x: 0, y: 0 };
    let velocity = { x: 0, y: 0 };
    let mode: 'undecided' | 'grid' | 'photo' = 'grid';
    let moved = 0;
    const down = (event: PointerEvent) => {
      moved = 0;
      const target = event.target as Element;
      if (event.button !== 0 || target.closest('[data-nodrag], button')) return;
      gsap.killTweensOf(offset.current);
      origin = { x: event.clientX, y: event.clientY };
      last = { ...origin, t: event.timeStamp };
      velocity = { x: 0, y: 0 };
      mode = target.closest('[data-sweep]') ? 'undecided' : 'grid';
    };
    const move = (event: PointerEvent) => {
      if (!last) return;
      if (mode === 'undecided') {
        const tx = event.clientX - origin.x;
        const ty = event.clientY - origin.y;
        if (Math.hypot(tx, ty) < 8) return;
        mode = Math.abs(tx) > Math.abs(ty) ? 'photo' : 'grid';
      }
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      const dt = Math.max(1, event.timeStamp - last.t);
      last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
      moved += Math.abs(dx) + Math.abs(dy);
      if (mode === 'photo') return;
      offset.current.x += dx;
      offset.current.y += dy;
      velocity = { x: velocity.x * 0.6 + (dx / dt) * 0.4, y: velocity.y * 0.6 + (dy / dt) * 0.4 };
      place();
    };
    const up = () => {
      if (!last) return;
      last = null;
      if (mode !== 'grid' || reducedMotion()) return;
      gsap.to(offset.current, { x: offset.current.x + velocity.x * 380, y: offset.current.y + velocity.y * 380, duration: 1.2, ease: 'power3.out', onUpdate: place });
    };
    const click = (event: MouseEvent) => {
      if (moved <= 8) {
        const target = event.target as Element;
        if (!target.closest('a, button')) target.closest('.cl-loop__tile')?.querySelector<HTMLAnchorElement>('.dc__name a')?.click();
        return;
      }
      event.preventDefault(); // le clic qui termine un glissement n'ouvre pas la fiche
      event.stopPropagation();
      moved = 0;
    };
    const key = () => {
      moved = 0;
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('click', click, true);
    element.addEventListener('keydown', key);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('click', click, true);
      element.removeEventListener('keydown', key);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [place]);

  // Au clavier : la carte qui reçoit le focus est ramenée au centre de la section.
  const center = (i: number, target: EventTarget) => {
    const cell = layout?.cells[i];
    if (!cell || !size || !layout || !(target as Element).matches(':focus-visible')) return;
    offset.current = { x: (size.width - layout.tileWidth) / 2 - cell.x, y: (size.height - layout.tileHeight) / 2 - cell.y };
    place();
  };

  const change = (apply: () => void) => {
    if (busy.current) return;
    gsap.killTweensOf(offset.current);
    const cards = section.current?.querySelectorAll('.cl-loop__card');
    const finish = () => {
      offset.current = { x: 0, y: 0 };
      apply();
      busy.current = false;
    };
    if (!cards || cards.length === 0 || reducedMotion()) return finish();
    busy.current = true;
    animateIn.current = true;
    gsap.to(cards, { scale: 0.7, opacity: 0, duration: 0.3, stagger: { each: 0.04, from: 'random' }, onComplete: finish });
  };
  const goTo = (next: number) => {
    const target = (next + tabs.length) % tabs.length;
    if (target === position) return;
    change(() => {
      setIndex(target);
      setGarment('');
    });
  };
  const pickGarment = (next: Garment | '') => {
    if (next !== garment) change(() => setGarment(next));
  };

  if (!tab) return null;
  return (
    <section id="collections" className="cl-sec" aria-labelledby="collections-title">
      <header className="cl-sec__head">
        <div className="ed__head cl-sec__title">
          <h2 id="collections-title" className="ed__title">
            <SwashTitle text={COLLECTIONS_SECTION.title} />
          </h2>
        </div>
        <Link className="btn-secondary" href={COLLECTION_PATH} data-track="collection_link">
          {COLLECTIONS_SECTION.all}
        </Link>
        {tab?.slug && (
          <Link className="btn-secondary" href={collectionPath(tab.slug)} data-track="collection_link">
            Voir la collection
          </Link>
        )}
      </header>
      <div className="cl-loop__row cl-view" role="group" aria-label="Affichage des robes">
        <button type="button" className="btn-secondary" aria-pressed={view === 'drag'} aria-label="Grille à glisser" title="Grille à glisser" onClick={() => setView('drag')}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
          </svg>
        </button>
        <button type="button" className="btn-secondary" aria-pressed={view === 'slider'} aria-label="Carrousel" title="Carrousel" onClick={() => setView('slider')}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M7 5h10v14H7zM3 8v8M21 8v8" />
          </svg>
        </button>
      </div>
      <div className="cl-loop__dock" data-nodrag="">
        {tabs.length > 1 && (
          <div className="cl-loop__row" role="group" aria-label="Collections">
            {tabs.map((t, i) => (
              <button key={t.key} type="button" className="btn-secondary" aria-pressed={i === position} onClick={() => goTo(i)}>
                {t.name}
              </button>
            ))}
          </div>
        )}
        <div className="cl-loop__row is-types" role="group" aria-label="Type de pièce">
          <button type="button" className="btn-secondary" aria-pressed={garment === ''} onClick={() => pickGarment('')}>
            Tous ({inTab.length})
          </button>
          {GARMENTS.map((g) => {
            const count = inTab.filter((d) => (d.garment ?? 'DRESS') === g).length;
            return (
              <button key={g} type="button" className="btn-secondary" aria-pressed={garment === g} disabled={count === 0} onClick={() => pickGarment(g)}>
                {GARMENT_LABEL[g]} ({count})
              </button>
            );
          })}
        </div>
      </div>
      <div className="cl-loop" ref={section} hidden={view !== 'drag'}>
      <ul className="cl-loop__world" style={{ visibility: layout ? 'visible' : 'hidden' }} onDragStart={(event) => event.preventDefault()}>
        {shown.map((dress, i) => (
          <li
            key={dress.id}
            className="cl-loop__tile"
            ref={(node) => {
              tiles.current[i] = node;
            }}
            style={layout ? { width: layout.tileWidth, height: layout.tileHeight } : undefined}
            onFocusCapture={(event) => center(i, event.target)}
          >
            <div className="cl-loop__card">
              <DressCardView dress={dress} />
            </div>
          </li>
        ))}
      </ul>
      <span className="cl-loop__gutter is-left" aria-hidden="true" />
      <span className="cl-loop__gutter is-right" aria-hidden="true" />

      <div className="cl-cursor" ref={cursor} aria-hidden="true">
        <span>Maintien</span>
      </div>

      </div>
      {view === 'slider' && <DressSlider key={`${position}-${garment}`} dresses={shown} />}
    </section>
  );
}
