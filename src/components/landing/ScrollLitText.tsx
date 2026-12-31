'use client';

import { useEffect, useRef } from 'react';

/* Réglages de texte-defilement.html, élargis pour des paragraphes. */
const FOCUS_LINE = 0.6;
const SHARP = 12; // mots pleinement allumés de chaque côté du focus
const FADE = 10; // mots sur lesquels la lumière s'éteint

/** Allume les mots des paragraphes voisins au fil du défilement. Le découpage se fait dans le navigateur : le texte du serveur reste intact. */
export function ScrollLitText() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const block = ref.current?.parentElement;
    if (!block || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const paragraphs = Array.from(block.querySelectorAll('p'));
    const originals = paragraphs.map((p) => p.innerHTML);
    const words: HTMLSpanElement[] = [];
    paragraphs.forEach((paragraph) => {
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      const nodes: Node[] = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const parts = (node.textContent ?? '').split(/(\s+)/).map((part) => {
          if (!part.trim()) return document.createTextNode(part);
          const span = document.createElement('span');
          span.textContent = part;
          span.style.transition = 'opacity .25s linear';
          words.push(span);
          return span;
        });
        (node as ChildNode).replaceWith(...parts);
      });
    });
    let frame = 0;
    const update = () => {
      frame = 0;
      const first = paragraphs[0]?.getBoundingClientRect();
      const last = paragraphs[paragraphs.length - 1]?.getBoundingClientRect();
      if (!first || !last) return;
      const focus = ((window.innerHeight * FOCUS_LINE - first.top) / (last.bottom - first.top)) * words.length;
      words.forEach((word, i) => {
        word.style.opacity = String(Math.min(1, Math.max(0, 1 - (Math.abs(i + 0.5 - focus) - SHARP) / FADE)));
      });
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      paragraphs.forEach((p, i) => (p.innerHTML = originals[i] ?? ''));
    };
  }, []);
  return <span ref={ref} hidden />;
}
