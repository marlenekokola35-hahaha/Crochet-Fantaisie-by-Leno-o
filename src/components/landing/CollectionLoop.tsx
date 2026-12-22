'use client';

import { gsap } from 'gsap';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DressCardView } from '@/components/shop/DressTile';
import { COLLECTIONS_SECTION } from '@/content/purchase';
import { cloudinaryTransform } from '@/lib/cloudinary-url';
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
  const tabs = useMemo(() => buildTabs(collections, dresses), [collections, dresses]);
  const [index, setIndex] = useState(0);
  const [garment, setGarment] = useState<Garment | ''>('');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const section = useRef<HTMLElement>(null);
  const tiles = useRef<Array<HTMLLIElement | null>>([]);
  const offset = useRef({ x: 0, y: 0 });
  const animateIn = useRef(false);
  const busy = useRef(false);
  const swipeStart = useRef<number | null>(null);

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
      // La barre d'adresse d'un téléphone change un peu la hauteur en défilant : la grille n'est pas recalculée pour si peu.
      setSize((previous) => (previous && previous.width === width && Math.abs(previous.height - height) < 120 ? previous : { width, height }));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => place(), [place, shown]);

  useEffect(() => {
    if (!animateIn.current) return;
    animateIn.current = false;
    const cards = section.current?.querySelectorAll('.cl-loop__card');
    if (cards && cards.length > 0) gsap.fromTo(cards, { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: { each: 0.05, from: 'random' }, ease: 'back.out(1.4)' });
  }, [position, garment]);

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
      if (moved <= 8) return;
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
  const cover = tab.imageUrl ?? inTab[0]?.image?.url ?? null;
  return (
    <section id="collections" className="cl-loop" ref={section} aria-labelledby="collections-title">
      <header className="cl-loop__head">
        <h2 id="collections-title">{COLLECTIONS_SECTION.title}</h2>
        <Link href={COLLECTION_PATH} data-track="collection_link">
          {COLLECTIONS_SECTION.all}
        </Link>
      </header>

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

      <div className="cl-loop__cover" data-nodrag="">
        <div
          key={tab.key}
          className="cl-loop__arch"
          onPointerDown={(event) => {
            swipeStart.current = event.clientX;
          }}
          onPointerUp={(event) => {
            const dx = swipeStart.current === null ? 0 : event.clientX - swipeStart.current;
            swipeStart.current = null;
            if (Math.abs(dx) > 50) goTo(position + (dx < 0 ? 1 : -1));
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover && <img src={cloudinaryTransform(cover, 'c_fill,ar_3:4,w_600,f_auto,q_auto')} alt="" draggable={false} loading="lazy" />}
          <div>
            <h3>{tab.name}</h3>
            <p>{COLLECTIONS_SECTION.count(inTab.length)}</p>
          </div>
        </div>
        {tabs.length > 1 && (
          <>
            <button type="button" className="cl-loop__arrow is-left" onClick={() => goTo(position - 1)} aria-label="Collection précédente">
              ‹
            </button>
            <button type="button" className="cl-loop__arrow is-right" onClick={() => goTo(position + 1)} aria-label="Collection suivante">
              ›
            </button>
          </>
        )}
        <Link className="cl-loop__go" href={tab.slug ? collectionPath(tab.slug) : COLLECTION_PATH} data-track="collection_link">
          Voir la collection
        </Link>
      </div>

      <div className="cl-loop__dock" data-nodrag="">
        {tabs.length > 1 && (
          <div className="cl-loop__row" role="group" aria-label="Collections">
            {tabs.map((t, i) => (
              <button key={t.key} type="button" aria-pressed={i === position} onClick={() => goTo(i)}>
                {t.name}
              </button>
            ))}
          </div>
        )}
        <div className="cl-loop__row is-types" role="group" aria-label="Type de pièce">
          <button type="button" aria-pressed={garment === ''} onClick={() => pickGarment('')}>
            Tous ({inTab.length})
          </button>
          {GARMENTS.map((g) => {
            const count = inTab.filter((d) => (d.garment ?? 'DRESS') === g).length;
            return (
              <button key={g} type="button" aria-pressed={garment === g} disabled={count === 0} onClick={() => pickGarment(g)}>
                {GARMENT_LABEL[g]} ({count})
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
