import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LegalHeader } from '@/components/shop/LegalHeader';
import { ABOUT } from '@/content/about';

describe('15 déc. : page « À propos »', () => {
  it('« Leno’o » : le N est en calligraphie, le titre reste lu d’un seul tenant', () => {
    const html = renderToStaticMarkup(<LegalHeader title={ABOUT.pageTitleSwash} />);
    expect(html).toContain('aria-label="Leno’o"');
    expect(html).toContain('<span class="swash">n</span>');
  });

  it('photos en alternance : passion à droite, vision à gauche, matière à droite', () => {
    expect(ABOUT.sections.map((s) => [s.id, s.side])).toEqual([['passion', 'droite'], ['vision', 'gauche'], ['matiere', 'droite']]);
  });

  it('photos épinglées seulement à partir de 48 rem, et le modèle du fond est présent', () => {
    const css = readFileSync(path.join(process.cwd(), 'src/styles/a-propos.css'), 'utf8');
    expect(css.slice(css.indexOf('@media (min-width: 48rem)'))).toMatch(/figure\.apropos__photo \{[^}]*position: sticky/);
    expect(existsSync(path.join(process.cwd(), 'public/models/crochet-vert.glb'))).toBe(true);
  });
});
