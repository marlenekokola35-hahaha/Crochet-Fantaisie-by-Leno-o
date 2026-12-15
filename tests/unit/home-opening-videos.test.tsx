import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ProcessVideo } from '@/components/landing/ProcessVideo';
import { CustomOrdersView, PhotographersView } from '@/components/content/ContentViews';
import { PageTransition } from '@/components/shop/PageTransition';
import { PHOTOGRAPHERS } from '@/content/studio-pages';
import { siteRulesFrom } from '@/content/site-rules';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: () => {}, prefetch: () => {} }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

const root = process.cwd();
const style = (file: string) => readFileSync(path.join(root, 'src/styles', file), 'utf8');

describe('15 déc. : transition d’ouverture du site, derrière le loader', () => {
  const html = renderToStaticMarkup(<PageTransition />);

  it('le HTML du serveur couvre déjà l’écran (traits dessinés en entier, épaisseur 850) : aucun clignotement avant le loader', () => {
    expect(html).toContain('class="page-transition is-opening"');
    expect(html.match(/stroke-width="850"/g)?.length).toBe(2);
  });

  it('styles : visible dès le départ, filet de sécurité sans JavaScript, jamais affichée avec « réduire les animations »', () => {
    const css = style('ui.css');
    expect(css).toMatch(/\.page-transition\.is-opening \{[^}]*visibility: visible[^}]*page-opening-failsafe 0s linear 14s forwards/);
    expect(css).toMatch(/html\.cf-loader-skip \.page-transition\.is-opening \{ animation-delay: 6s; \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.page-transition \{ display: none; \} \}/);
    // Le loader (z-index 10000) passe devant la transition (9998).
    expect(css).toMatch(/\.page-transition \{[^}]*z-index: 9998/);
    expect(style('loader.css')).toMatch(/\.cf-loader \{[^}]*z-index: 10000/);
  });

  it('le loader annonce sa sortie, et la transition l’écoute', () => {
    expect(readFileSync(path.join(root, 'src/components/shop/FirstLoadLoader.tsx'), 'utf8')).toContain('LOADER_EXIT_EVENT');
    expect(readFileSync(path.join(root, 'src/components/shop/PageTransition.tsx'), 'utf8')).toContain('addEventListener(LOADER_EXIT_EVENT');
  });
});

describe('15 déc. : trois vidéos WebM, lues depuis Cloudinary', () => {
  const rules = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);

  it('accueil : le bloc Processus lit la nouvelle vidéo', () => {
    const html = renderToStaticMarkup(<ProcessVideo />);
    expect(html).toContain('class="proc__video"');
    expect(html).toContain('/video/processus.webm');
    expect(html).toContain('/video/processus-poster.webp');
  });

  it('page Sur mesure : la vidéo est sous l’introduction, avant le premier parcours', () => {
    const html = renderToStaticMarkup(<CustomOrdersView rules={rules} hrefs={{ location: null, achat: null }} />);
    expect(html).toContain('/video/sur-mesure.webm');
    expect(html.indexOf('legal-hero__intro')).toBeLessThan(html.indexOf('cf-video'));
    expect(html.indexOf('cf-video')).toBeLessThan(html.indexOf('cf-section'));
  });

  it('page Photographes : la vidéo suit le paragraphe d’accroche, avant le premier bloc', () => {
    const html = renderToStaticMarkup(<PhotographersView whatsappHref={null} />);
    expect(html).toContain('/video/photographes.webm');
    expect(html.indexOf(PHOTOGRAPHERS.lead.slice(0, 20))).toBeLessThan(html.indexOf('cf-video'));
    expect(html.indexOf('cf-video')).toBeLessThan(html.indexOf('cf-section'));
  });

  it('Cloudinary : le lecteur demande le WebM (f_webm) et retombe sur le fichier du site si besoin', () => {
    const src = readFileSync(path.join(root, 'src/components/shop/LoopVideo.tsx'), 'utf8');
    expect(src).toContain("replace('f_auto,', 'f_webm,')");
    expect(src).toContain('onError={() => setCurrent(src)}');
  });

  it.each(['processus', 'sur-mesure', 'photographes'])('public/video/%s.webm : vrai WebM, léger, avec son affiche', (name) => {
    const file = path.join(root, 'public/video', `${name}.webm`);
    expect(readFileSync(file).subarray(0, 4).toString('hex')).toBe('1a45dfa3'); // en-tête Matroska / WebM
    expect(statSync(file).size).toBeLessThan(3 * 1024 * 1024);
    expect(existsSync(path.join(root, 'public/video', `${name}-poster.webp`))).toBe(true);
  });

  it('styles : vidéo de la colonne, d’un bord à l’autre sur téléphone', () => {
    const css = style('content-pages.css');
    expect(css).toMatch(/\.cf-video \{ margin: [^;]*calc\(-1 \* var\(--gutter/);
    expect(css).toMatch(/\.cf-video__el \{[^}]*aspect-ratio: 16 \/ 9/);
  });
});
