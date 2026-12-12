import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WebglShowcase } from '@/components/shop/WebglShowcase';
import type { ShowcaseItem } from '@/lib/shop/showcase';

const item = (slug: string): ShowcaseItem => ({ href: `/robe/${slug}`, src: `https://res.cloudinary.com/demo/image/upload/${slug}.webp`, alt: `Robe ${slug}`, title: `Robe ${slug}`, subtitle: 'dès 25 000 FCFA / 24 h' });

describe('carrousel WebGL des robes : HTML du serveur', () => {
  const three = ['aya', 'fanta', 'mariam'].map(item);

  it('contient un vrai lien par robe vers sa fiche, mesuré, exploré par le clavier via le carrousel (tabindex -1)', () => {
    const html = renderToString(<WebglShowcase items={three} label="Les robes" />);
    for (const robe of three) expect(html).toContain(`href="${robe.href}"`);
    expect((html.match(/data-track="carousel_dress"/g) ?? []).length).toBe(3);
    expect(html).toContain('data-mode="webgl"');
    expect(html).toContain('tabindex="-1"');
  });

  it('avec moins de 3 robes : la grille de cartes est visible, jamais de carrousel', () => {
    const html = renderToString(<WebglShowcase items={three.slice(0, 2)} label="Les robes" />);
    expect(html).toContain('data-mode="fallback"');
    expect(html).not.toContain('tabindex="-1"');
  });

  it('sans WebGL2 on peut proposer le curseur d’origine à la place', () => {
    const html = renderToString(<WebglShowcase items={three.slice(0, 1)} label="Les robes" fallback={<p>CURSEUR</p>} />);
    expect(html).toContain('CURSEUR');
  });

  it('sans JavaScript : la liste redevient visible (noscript)', () => {
    expect(renderToString(<WebglShowcase items={three} label="Les robes" />)).toContain('.cf-showcase__stage{display:none!important}');
  });
});

describe('moteur WebGL porté', () => {
  const source = readFileSync(path.resolve(__dirname, '../../src/lib/webgl/flex-carousel.ts'), 'utf8');

  it('sait tout libérer au démontage', () => {
    expect(source).toContain('const destroy = () =>');
    for (const needle of ['cancelAnimationFrame(raf)', 'resizeObserver.disconnect()', 'intersectionObserver.disconnect()', "document.removeEventListener('visibilitychange'", 'WEBGL_lose_context', 'container.remove()']) {
      expect(source).toContain(needle);
    }
  });

  it('n’écrit jamais un titre venant de la base avec innerHTML, et prend OGL en npm (plus de CDN)', () => {
    expect(source).not.toMatch(/titleEl\.innerHTML/);
    expect(source).toContain("from 'ogl'");
    expect(source).not.toContain('cdn.jsdelivr.net');
    expect(source).not.toContain('unsplash');
  });

  it('un clic sur n’importe quelle carte ouvre sa fiche (option selectOnAnyClick)', () => {
    expect(source).toContain('settings.selectOnAnyClick');
  });
});
