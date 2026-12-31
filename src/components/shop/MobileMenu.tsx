'use client';

import { gsap } from 'gsap';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { copyrightLine } from '@/content/copyright';
import { splitMenuItems, type MenuItem } from '@/lib/shop/menu';
import { MOBILE_MENU_MAX_WIDTH, isMobileMenuOpen, menuNumber, setMobileMenu, subscribeToMobileMenu } from '@/lib/shop/mobile-menu-state';
import { prefersReducedMotion } from '@/lib/shop/motion';
import type { MenuContact } from '@/lib/shop/socials';
import { CLOSE_MENU_EVENT } from './PageTransition';

/** La fermeture rejoue l'ouverture à l'envers, CLOSE_SPEED fois plus vite. */
const CLOSE_SPEED = 1.8;

interface MobileMenuProps {
  items: readonly MenuItem[];
  /** WhatsApp et e-mail de l'entreprise, en pied du menu (13 déc. 2026 : plus de liens vers les réseaux). */
  contacts: readonly MenuContact[];
}

/**
 * Menu plein écran du téléphone (meilleur_menu.html) : deux panneaux qui se déploient comme un coffre, liens numérotés qui montent
 * un à un, WhatsApp et e-mail de l'entreprise écrits en lettres en pied, puis la mention de droits. Le bouton (deux traits qui deviennent une croix) et le logo cliquable restent dans l'en-tête, AU-DESSUS du panneau :
 * toucher le logo ramène à l'accueil et referme le menu.
 *
 * Sous 700 px seulement : au-delà, c'est l'ancien menu à rideaux (MenuModal) qui sert.
 * Se referme : bouton, Échap, lien touché, changement de page, passage en grand écran, ou demande de la transition de page.
 * « Réduire les animations » : le panneau s'ouvre et se ferme sans mouvement.
 */
export function MobileMenu({ items, contacts }: MobileMenuProps) {
  const open = useSyncExternalStore(subscribeToMobileMenu, isMobileMenuOpen, () => false);
  const pathname = usePathname();
  const rootRef = useRef<HTMLElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const reduced = useRef(false);
  const { major, minor } = splitMenuItems(items);

  // Construction de la timeline une fois (équivalent de `menuTimeline` du fichier d'origine).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    reduced.current = prefersReducedMotion();
    const context = gsap.context(() => {
      // États de départ posés par GSAP (et non en CSS) : il relit ensuite des valeurs qu'il comprend, sans conversion de pourcentages en pixels.
      gsap.set('.mm-panel', { scaleY: 0 });
      gsap.set('.mm-link', { yPercent: 110 });
      gsap.set('.mm-foot', { opacity: 0, y: 40 });
      const tl = gsap.timeline({ paused: true });
      tl.to('.mm-panel', { scaleY: 1, duration: 0.85, ease: 'power4.inOut', stagger: 0.05 })
        .to('.mm-link', { yPercent: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07 }, '-=0.3')
        .to('.mm-foot', { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.5');
      timeline.current = tl;
    }, root);
    return () => {
      context.revert();
      timeline.current = null;
    };
  }, []);

  // Ouverture / fermeture suivant l'état partagé.
  useEffect(() => {
    const root = rootRef.current;
    const tl = timeline.current;
    if (!root || !tl) return undefined;
    const html = document.documentElement;
    if (open) {
      root.classList.add('is-open');
      html.classList.add('mm-open');
      if (reduced.current) tl.progress(1);
      else tl.timeScale(1).play();
      const focusTimer = window.setTimeout(() => root.querySelector<HTMLElement>('.mm-item')?.focus({ preventScroll: true }), reduced.current ? 0 : 500);
      return () => window.clearTimeout(focusTimer);
    }
    if (!root.classList.contains('is-open')) {
      html.classList.remove('mm-open');
      return undefined;
    }
    const done = () => {
      root.classList.remove('is-open');
      html.classList.remove('mm-open');
    };
    if (reduced.current) {
      tl.progress(0);
      done();
      return undefined;
    }
    // L'état « ouvert » de la page (barre transparente, défilement bloqué) ne tombe qu'à la fin de la fermeture.
    tl.eventCallback('onReverseComplete', done);
    // On referme plus vite qu'on n'ouvre : ~1 s au lieu de ~1,8 s (on a touché un lien, on veut la page).
    tl.timeScale(CLOSE_SPEED).reverse();
    return undefined;
  }, [open]);

  // Fermetures : changement de page, Échap, grand écran, demande de la transition, toucher le logo ou un lien.
  useEffect(() => {
    setMobileMenu(false);
  }, [pathname]);

  useEffect(() => {
    const close = () => setMobileMenu(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isMobileMenuOpen()) {
        close();
        document.querySelector<HTMLElement>('.mm-toggle')?.focus({ preventScroll: true });
      }
    };
    const onClick = (event: MouseEvent) => {
      if (!isMobileMenuOpen()) return;
      if ((event.target as Element | null)?.closest?.('[data-mm-close]')) close();
    };
    const media = window.matchMedia(`(min-width: ${MOBILE_MENU_MAX_WIDTH + 1}px)`);
    const onMedia = () => {
      if (media.matches) close();
    };
    window.addEventListener(CLOSE_MENU_EVENT, close);
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener(CLOSE_MENU_EVENT, close);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
      media.removeEventListener('change', onMedia);
      document.documentElement.classList.remove('mm-open');
    };
  }, []);

  return (
    <nav ref={rootRef} data-lenis-prevent="" id="menu-mobile" className="mm-overlay" aria-label="Menu principal" {...(open ? {} : { 'aria-hidden': true })}>
      <div className="mm-panels" aria-hidden="true">
        <div className="mm-panel mm-panel-top" />
        <div className="mm-panel mm-panel-bottom" />
      </div>

      <div className="mm-body">
        <ul className="mm-links">
          {major.map((item, index) => {
            const current = item.href === pathname;
            return (
              <li key={item.href} className="mm-mask">
                <Link className="mm-link mm-item" href={item.href} data-mm-close="" data-track="menu_link" {...(current ? { 'aria-current': 'page' as const } : {})}>
                  <span className="mm-num" aria-hidden="true">
                    {menuNumber(index)}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          {/* Pages secondaires (Comment ça marche, Sur mesure, FAQ) : en petit, sous la navigation principale. */}
          {minor.map((item) => {
            const current = item.href === pathname;
            return (
              <li key={item.href} className="mm-mask mm-mask--small">
                <Link className="mm-link mm-link--small mm-item" href={item.href} data-mm-close="" data-track="menu_link" {...(current ? { 'aria-current': 'page' as const } : {})}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mm-foot">
        {contacts.length > 0 && (
          <ul className="mm-socials" aria-label="Nous joindre">
            {contacts.map((contact) => (
              <li key={contact.name}>
                <a className="mm-social mm-item" href={contact.href} data-track="social_link" {...(contact.name === 'mail' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                  {contact.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mm-meta">{copyrightLine()}</p>
      </div>
    </nav>
  );
}
