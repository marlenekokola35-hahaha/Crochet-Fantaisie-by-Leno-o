'use client';

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/shop/motion';

// « BY LENO’O » en Anton (licence OFL), converti en tracés : rendu identique partout, lettres posées sur le bloc vert.
const LETTERS: ReadonlyArray<readonly [number, string]> = [[0, "M78 0V1760H555Q747 1760 834.5 1666.5Q922 1573 922 1358V1281Q922 1157 877.5 1080.0Q833 1003 742 979Q861 949 901.5 838.5Q942 728 942 569Q942 398 910.0 270.0Q878 142 794.0 71.0Q710 0 555 0ZM422 1097H494Q543 1097 557.0 1135.0Q571 1173 571 1226V1403Q571 1488 496 1488H422ZM457 310Q594 310 594 440V660Q594 735 571.5 778.5Q549 822 487 822H422V312Q444 310 457 310Z"], [992, "M291 0V579L10 1760H359L457 1164L555 1760H903L623 579V0Z"], [2410, "M78 0V1760H430V300H792V0Z"], [3236, "M78 0V1760H782V1420H436V1077H768V746H436V343H805V0Z"], [4091, "M78 0V1760H440L602 917V1760H942V0H598L422 880V0Z"], [5123, "M498 -16Q287 -16 175.5 111.5Q64 239 64 480V1316Q64 1542 174.5 1659.0Q285 1776 498 1776Q711 1776 821.5 1659.0Q932 1542 932 1316V480Q932 239 820.5 111.5Q709 -16 498 -16ZM501 308Q581 308 581 463V1322Q581 1452 503 1452Q415 1452 415 1319V461Q415 379 435.0 343.5Q455 308 501 308Z"], [6131, "M111 1244 177 1480H50V1778H424V1489L322 1244Z"], [6618, "M498 -16Q287 -16 175.5 111.5Q64 239 64 480V1316Q64 1542 174.5 1659.0Q285 1776 498 1776Q711 1776 821.5 1659.0Q932 1542 932 1316V480Q932 239 820.5 111.5Q709 -16 498 -16ZM501 308Q581 308 581 463V1322Q581 1452 503 1452Q415 1452 415 1319V461Q415 379 435.0 343.5Q455 308 501 308Z"]];

/** Les lettres sortent du bloc une à une au fil du défilement. */
export function FooterWatermark() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg || prefersReducedMotion()) return undefined;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const rect = svg.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
      svg.querySelectorAll<SVGGElement>('g').forEach((letter, i) => {
        const t = Math.min(1, Math.max(0, progress * 1.8 - i * 0.09));
        letter.style.transform = `translateY(${(1 - t) ** 3 * 1778}px)`;
      });
    };
    const request = () => { if (!frame) frame = window.requestAnimationFrame(paint); };
    paint();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
    };
  }, []);
  return (
    <svg ref={ref} className="fz-mark" viewBox="0 -1778 7614 1778" preserveAspectRatio="none" style={{ aspectRatio: '7614 / 2311' }} aria-hidden="true" focusable="false">
      {LETTERS.map(([x, d]) => (
        <g key={x}>
          <path transform={`translate(${x} 0) scale(1 -1)`} d={d} />
        </g>
      ))}
    </svg>
  );
}
