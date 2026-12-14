import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AboutTeaser } from '@/components/landing/AboutTeaser';
import { CollectionsBlock } from '@/components/landing/CollectionsBlock';
import { FaqExtract } from '@/components/landing/FaqExtract';
import { LenooCta } from '@/components/landing/LenooCta';
import { ProcessusBlock } from '@/components/landing/ProcessusBlock';
import { PREVIEW_OFFSET, previewCenter } from '@/components/landing/MomentsList';
import { CustomTeaser, PhotographersTeaser } from '@/components/landing/StudioTeasers';
import { WhatsappFloat } from '@/components/shop/WhatsappFloat';
import { siteRulesFrom } from '@/content/site-rules';
import { COLLECTIONS_SECTION } from '@/content/purchase';
import { HOME_CUSTOM, HOME_FAQ, HOME_PHOTOGRAPHERS } from '@/content/home';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

let pathname: string | null = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

const style = (file: string) => readFileSync(path.join(process.cwd(), 'src/styles', file), 'utf8');

describe('accueil 14 déc. : bouton WhatsApp flottant', () => {
  it('absent de la page d’accueil, présent sur les autres pages', () => {
    pathname = '/';
    expect(renderToStaticMarkup(<WhatsappFloat href="https://wa.me/2250700000000" />)).toBe('');
    pathname = '/faq';
    const html = renderToStaticMarkup(<WhatsappFloat href="https://wa.me/2250700000000" />);
    expect(html).toContain('class="wa-float"');
    expect(html).toContain('href="https://wa.me/2250700000000"');
  });
});

describe('accueil 14 déc. : fondatrice, photo épinglée et texte qui défile', () => {
  const html = renderToStaticMarkup(<AboutTeaser />);

  it('le portrait précède le texte, et le texte est en trois temps (le titre h2 reste dans le premier)', () => {
    expect(html.indexOf('founder__photo')).toBeLessThan(html.indexOf('founder__text'));
    expect(html.match(/class="founder__beat"/g)?.length).toBe(3);
    expect(html.indexOf('founder__beat')).toBeLessThan(html.indexOf('id="home-about-title"'));
    expect(html).toContain('Fondatrice &amp; Directrice créative');
    expect(html).toContain('Derrière chaque création, une vision.');
  });

  it('styles : sur ordinateur la photo est épinglée sous l’en-tête et chaque temps du texte occupe au moins 62 % de la hauteur d’écran', () => {
    const css = style('home-intro.css');
    const desktop = css.slice(css.indexOf('@media (min-width: 48rem) {\n  .founder'));
    expect(desktop).toMatch(/\.founder \{[^}]*align-items: start/); // sans cela la photo s'étire sur toute la colonne et ne peut pas coller
    expect(desktop).toMatch(/\.founder__photo \{[^}]*position: sticky;[^}]*top: calc\(var\(--header-h, 72px\) \+ 2rem\)/);
    expect(desktop).toMatch(/\.founder__beat \{[^}]*min-height: max\(26rem, 62svh\)/);
    // Téléphone : aucune règle de la fondatrice n'épingle quoi que ce soit en dehors de la requête « ordinateur ».
    const phoneRules = css.slice(0, css.indexOf('@media (min-width: 48rem) {\n  .founder')).split('\n').filter((line) => line.includes('.founder'));
    expect(phoneRules.length).toBeGreaterThan(0);
    for (const line of phoneRules) expect(line).not.toContain('sticky');
  });
});

describe('accueil 14 déc. : boutons secondaires sans flèche (composant .btn-secondary du DS)', () => {
  const rules = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);
  const blocks: Array<[string, string]> = [
    ['Découvrir son histoire', renderToStaticMarkup(<AboutTeaser />)],
    [COLLECTIONS_SECTION.all, renderToStaticMarkup(<CollectionsBlock collections={[]} />)],
    [HOME_PHOTOGRAPHERS.cta, renderToStaticMarkup(<PhotographersTeaser />)],
    [HOME_CUSTOM.cta, renderToStaticMarkup(<CustomTeaser />)],
    [HOME_FAQ.cta, renderToStaticMarkup(<FaqExtract rules={rules} />)],
  ];

  it.each(blocks)('« %s » : bouton secondaire, libellé sans flèche', (label, html) => {
    expect(html).toContain(`>${label}</a>`);
    expect(html).toMatch(new RegExp(`<a[^>]*class="btn-secondary"[^>]*>${label}</a>`)); // composant du DS, plus un lien souligné
    expect(html).not.toMatch(/→|&rarr;|&#8594;/);
  });

  it('le bouton du Processus et celui de la carte avant le contact sont le même composant', () => {
    for (const html of [renderToStaticMarkup(<ProcessusBlock />), renderToStaticMarkup(<LenooCta whatsappHref={null} reservationOpen />)]) {
      expect(html).toContain('class="btn-secondary btn-process"');
      const button = html.slice(html.indexOf('class="btn-secondary btn-process"'), html.indexOf('</a>', html.indexOf('class="btn-secondary btn-process"')));
      expect(button).toMatch(/>Découvrir notre processus$/); // texte simple : même rendu que les autres boutons secondaires
      expect(button).not.toMatch(/<em|<span/); // le titre « Processus » a ses propres <span>, le bouton aucun
      expect(html).not.toMatch(/→|&rarr;/);
    }
  });

  it('design-system.css : gabarit 52 px, pilule, contour, états clavier et « réduire les animations », sans flèche et sans valeur de couleur codée en dur', () => {
    const css = style('design-system.css');
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).toMatch(/\.btn-secondary \{[^}]*min-height: var\(--control-h\)[^}]*border: 1px solid var\(--sec-fg\)[^}]*border-radius: var\(--radius-pill\)/);
    expect(code).toMatch(/\.btn-secondary:is\(:hover, :focus-visible\)/);
    expect(code).toMatch(/\.btn-secondary:active/);
    expect(code).toMatch(/\.btn-secondary:focus-visible \{ outline: 2px solid var\(--sec-accent\); outline-offset: 3px/);
    expect(code).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.btn-secondary \{ transition: none; \}/);
    expect(code).not.toMatch(/::(after|before)/);
    expect(style('process-cta.css')).not.toMatch(/btn-process\s+em/); // plus d'italique sur le mot du milieu
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/); // le DS : uniquement des tokens
  });

  it('tokens du DS présents dans tokens.css, et la feuille est chargée par le layout de la boutique', () => {
    const tokens = style('tokens.css');
    for (const name of ['--control-h: 3.25rem', '--radius-pill: 999px', '--motion-std: 250ms', '--color-green-raised: #143524', '--color-danger-on-dark']) expect(tokens).toContain(name);
    expect(readFileSync(path.join(process.cwd(), 'src/app/(boutique)/layout.tsx'), 'utf8')).toContain("import '@/styles/design-system.css';");
  });

  it('aucune feuille de l’accueil n’ajoute de flèche aux liens secondaires (.ed__link, .btn-process)', () => {
    for (const file of ['editorial.css', 'landing.css', 'process-cta.css', 'v21.css', 'uniforme.css']) {
      expect(style(file)).not.toMatch(/\.(ed__link|btn-process)[^{]*::(after|before)/);
    }
  });
});

describe('accueil 14 déc. : « Moments », l’image au survol ne déborde plus', () => {
  const box = { width: 800, height: 600 };
  const image = { width: 288, height: 360 };
  const inside = (center: { x: number; y: number }) =>
    center.x - image.width / 2 >= 0 && center.x + image.width / 2 <= box.width && center.y - image.height / 2 >= 0 && center.y + image.height / 2 <= box.height;

  it('au milieu de la liste, l’image se pose à droite du curseur comme avant', () => {
    expect(previewCenter({ x: 100, y: 300 }, box, image)).toEqual({ x: 100 + PREVIEW_OFFSET, y: 300 });
  });

  it('près du bord droit, en haut ou en bas : l’image reste entièrement dans la boîte de la liste', () => {
    for (const x of [0, 300, 600, 700, 799, 800]) {
      for (const y of [0, 20, 300, 580, 600]) expect(inside(previewCenter({ x, y }, box, image)), `curseur (${x}, ${y})`).toBe(true);
    }
    expect(previewCenter({ x: 790, y: 5 }, box, image)).toEqual({ x: box.width - image.width / 2, y: image.height / 2 });
  });

  it('boîte plus petite que l’image : l’image se cale au bord gauche / haut sans valeur absurde', () => {
    expect(previewCenter({ x: 50, y: 50 }, { width: 200, height: 200 }, image)).toEqual({ x: image.width / 2, y: image.height / 2 });
  });

  it('styles : filet de sécurité contre le défilement horizontal, sans créer de zone de défilement (le titre épinglé continue de coller)', () => {
    const css = style('v21.css');
    expect(css).toMatch(/#moments \{ overflow-x: clip; \}/);
    expect(css).not.toMatch(/#moments \{[^}]*overflow(-x)?: hidden/);
  });
});
