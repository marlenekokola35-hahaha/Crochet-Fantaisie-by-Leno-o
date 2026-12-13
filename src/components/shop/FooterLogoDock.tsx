'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { type Box, type DockRange, dockProgress, dockRange, dockTransform, easeDock, linksFade, snapProgress, transformCss } from '@/lib/shop/footer-dock';

/**
 * Ne rend rien. Le logo de l'en-tête (`.site-header .brand`) quitte l'en-tête quand le pied de page arrive et se pose, à gauche, à
 * l'emplacement du logo du pied de page (`.site-footer .footer-logo img`) ; les liens de l'en-tête s'effacent avant son arrivée.
 * Un seul logo : tant que ce script tourne, celui du pied de page est invisible (classe `has-footer-dock`, voir footer-dock.css) ; le pied de page étant en or champagne,
 * le logo s'assombrit en route (`--dock-ink`) ;
 * sans JavaScript, rien ne change (logo de l'en-tête en haut, logo du pied de page en bas).
 *
 * Tout est lié à `window.scrollY` : c'est le défilement lissé par Lenis (accueil) ou le défilement natif (autres pages). Le logo suit la
 * position réelle de l'emplacement du pied de page à chaque image, donc il reste exact même si la page change de hauteur.
 * Composé avec le héros de l'accueil sans conflit : le héros agit sur l'image du logo, ce script sur son lien.
 */
export function FooterLogoDock() {
  const pathname = usePathname();

  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header');
    const brand = header?.querySelector<HTMLElement>('.brand');
    const footer = document.querySelector<HTMLElement>('.site-footer');
    const target = footer?.querySelector<HTMLElement>('.footer-logo img');
    if (!header || !brand || !footer || !target) return undefined;

    const root = document.documentElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let range: DockRange = { start: 0, end: 1 };
    let rest: Box = { cx: 0, cy: 0, width: 1 };
    let frame = 0;

    const centerOf = (rect: DOMRect): Box => ({ cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, width: rect.width });

    const apply = () => {
      frame = 0;
      const raw = dockProgress(window.scrollY, range);
      const progress = reduced.matches ? snapProgress(raw) : raw;
      const fade = linksFade(progress);
      header.style.setProperty('--dock-fade', fade.toFixed(3));
      header.dataset.dockHidden = fade >= 1 ? 'true' : 'false';
      if (progress <= 0) {
        brand.style.transform = '';
        header.style.setProperty('--dock-ink', '0');
        header.dataset.dock = 'rest';
        return;
      }
      // Position réelle de l'emplacement du pied de page, relue à chaque image.
      const to = centerOf(target.getBoundingClientRect());
      const eased = easeDock(progress);
      // Le pied de page est en or champagne : le logo or s'assombrit en arrivant (footer-dock.css).
      header.style.setProperty('--dock-ink', eased.toFixed(3));
      brand.style.transform = transformCss(dockTransform(eased, rest, to));
      header.dataset.dock = progress >= 1 ? 'landed' : 'moving';
    };

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(apply);
    };

    // Mesures de repos : logo sans déplacement, et position du pied de page dans la page. À refaire quand l'écran ou la page changent de taille.
    const measure = () => {
      brand.style.transform = '';
      rest = centerOf(brand.getBoundingClientRect());
      const scroll = window.scrollY;
      const logoRect = target.getBoundingClientRect();
      range = dockRange({
        viewportHeight: window.innerHeight,
        footerTop: footer.getBoundingClientRect().top + scroll,
        logoCenter: logoRect.top + scroll + logoRect.height / 2,
        maxScroll: Math.max(document.documentElement.scrollHeight - window.innerHeight, 0),
      });
      apply();
    };

    root.classList.add('has-footer-dock');
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    reduced.addEventListener('change', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      reduced.removeEventListener('change', measure);
      observer?.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
      brand.style.transform = '';
      header.style.removeProperty('--dock-fade');
      header.style.removeProperty('--dock-ink');
      delete header.dataset.dock;
      delete header.dataset.dockHidden;
      root.classList.remove('has-footer-dock');
    };
    // Le pied de page et l'en-tête restent montés d'une page à l'autre : on refait les mesures à chaque changement de page.
  }, [pathname]);

  return null;
}
