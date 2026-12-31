'use client';

import { useRef } from 'react';
import { DressCardView } from '@/components/shop/DressTile';
import { Arrow } from '@/components/shop/ProductGallery';
import type { DressCardData } from '@/server/services/rental-catalog.queries';

/** Affichage en carrousel : 3 cartes à la fois sur ordinateur, 1 sur téléphone, avec une flèche de chaque côté (en boucle). */
export function DressSlider({ dresses }: { dresses: readonly DressCardData[] }) {
  const track = useRef<HTMLUListElement>(null);
  const move = (direction: 1 | -1) => {
    const row = track.current;
    const card = row?.firstElementChild as HTMLElement | null;
    if (!row || !card) return;
    const max = row.scrollWidth - row.clientWidth;
    const atEdge = direction === 1 ? row.scrollLeft >= max - 2 : row.scrollLeft <= 2;
    if (atEdge) row.scrollTo({ left: direction === 1 ? 0 : max, behavior: 'smooth' });
    else row.scrollBy({ left: direction * (card.offsetWidth + 16), behavior: 'smooth' });
  };
  return (
    <div className="ds">
      <ul className="ds__track" ref={track}>
        {dresses.map((dress) => (
          <li key={dress.id} className="ds__item">
            <DressCardView dress={dress} />
          </li>
        ))}
      </ul>
      {dresses.length > 1 && (
        <>
          <button type="button" className="ds__arrow is-prev" aria-label="Robes précédentes" onClick={() => move(-1)}>
            <Arrow direction="prev" />
          </button>
          <button type="button" className="ds__arrow is-next" aria-label="Robes suivantes" onClick={() => move(1)}>
            <Arrow direction="next" />
          </button>
        </>
      )}
    </div>
  );
}
