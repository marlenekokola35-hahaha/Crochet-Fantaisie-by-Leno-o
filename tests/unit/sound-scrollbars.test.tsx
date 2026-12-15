import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SoundToggle } from '@/components/shop/SoundToggle';

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('15 déc. : son d’ambiance avec bouton', () => {
  it('silence par défaut : bouton « Activer le son », non enfoncé, sans fichier audio chargé au rendu', () => {
    const html = renderToStaticMarkup(<SoundToggle />);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label="Activer le son"');
    expect(html).not.toContain('<audio');
  });

  it('le bouton est dans la mise en page du site (la musique continue d’une page à l’autre) et ses styles sont chargés', () => {
    const layout = read('src/app/(boutique)/layout.tsx');
    expect(layout).toContain('<SoundToggle />');
    expect(layout).toContain("import '@/styles/sound.css'");
  });

  it('le son : MP3 léger de boucle, lu depuis Cloudinary avec repli sur le site', () => {
    const file = path.join(root, 'public/audio/ambiance-glamour.mp3');
    const head = readFileSync(file).subarray(0, 3).toString('latin1');
    expect(head === 'ID3' || readFileSync(file)[0] === 0xff).toBe(true); // en-tête MP3
    expect(statSync(file).size).toBeLessThan(1.5 * 1024 * 1024);
    const code = read('src/components/shop/SoundToggle.tsx');
    expect(code).toContain("'/audio/ambiance-glamour.mp3'");
    expect(code).toContain('cld(SRC)');
    expect(code).toContain('audio.src = SRC'); // repli quand Cloudinary n'a pas encore le fichier
    expect(code).toContain("'visibilitychange'"); // pause quand l'onglet passe en arrière-plan
  });

  it('styles : en bas à droite, au-dessus de « Contact » sur ordinateur, remonté au-dessus de la barre d’achat, jamais animé si on réduit les animations', () => {
    const css = read('src/styles/sound.css');
    expect(css).toMatch(/\.sound-toggle \{[^}]*position: fixed/);
    expect(css).toMatch(/@media \(min-width: 60rem\)[^}]*\{[^}]*\.sound-toggle \{[^}]*bottom: calc\(/s);
    expect(css).toContain('body:has(.sticky-buy.is-visible) .sound-toggle');
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*animation: none/);
  });
});

describe('15 déc. : barres de défilement dorées sur tout le site', () => {
  const css = read('src/styles/scrollbars.css');

  it('chargées avec le site public, à spécificité nulle : les barres volontairement masquées le restent', () => {
    expect(read('src/app/(boutique)/layout.tsx')).toContain("import '@/styles/scrollbars.css'");
    expect(css).toContain(':where(html:has(.site-header))');
    expect(css).not.toMatch(/^html:has/m);
  });

  it('souris + Chrome/Safari : pouce doré arrondi ; sans scrollbar-color (Chrome ignorerait alors ces styles)', () => {
    const block = css.slice(css.indexOf('@media (hover: hover) and (pointer: fine)'));
    expect(block).toContain('@supports selector(::-webkit-scrollbar)');
    expect(block).toContain('::-webkit-scrollbar-thumb');
    expect(block).toMatch(/border-radius: 999px/);
    expect(block).not.toContain('scrollbar-color');
  });

  it('Firefox et écrans tactiles : propriétés standard, fines et dorées', () => {
    expect(css).toMatch(/@media \(hover: none\), \(pointer: coarse\) \{[^}]*scrollbar-width: thin; scrollbar-color: var\(--cf-sb-gold\) transparent/);
    expect(css).toMatch(/@supports not selector\(::-webkit-scrollbar\) \{[^}]*scrollbar-width: thin/);
  });

  it('le panier reprend la barre commune (plus de réglage brun à part) ; les carrousels restent sans barre', () => {
    const shop = read('src/styles/shop.css');
    expect(shop).not.toMatch(/\.cart-scroll[^\n]*scrollbar-color/);
    expect(shop).toMatch(/\.carousel-track \{[^}]*scrollbar-width: none/);
    expect(shop).toMatch(/\.gallery-track \{[^}]*scrollbar-width: none/);
  });
});
