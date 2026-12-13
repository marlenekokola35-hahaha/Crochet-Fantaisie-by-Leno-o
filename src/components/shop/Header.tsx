import Link from 'next/link';
import type { MenuItem } from '@/lib/shop/menu';
import { MODAL_HASHES, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { CartButton } from './CartButton';
import { HeaderScrollState } from './HeaderScrollState';
import { MobileMenuToggle } from './MobileMenuToggle';
import { ModalLink } from './ModalLink';

function MenuIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M3 11h24M3 19h24" />
    </svg>
  );
}

/**
 * En-tête (maquette de référence, 10 déc. 2026) : FIXE en haut et SANS FOND, en haut de la page comme après défilement (thème : theme-vert.css).
 * Un seul logo pour tout le site : le monogramme sans fond.
 * Ordinateur : liens de part et d'autre du logo (À propos, Collection | logo | Contact, « Réserver maintenant »), pas de « hamburger ».
 * Téléphone : menu (deux traits) à gauche, logo au centre, bouton « Réserver » et icône du panier à droite ; les liens sont dans le menu plein écran.
 * Les liens viennent de `buildHeaderLinks` : seules les pages qui existent sont proposées.
 */
export function Header({ storeName, links, reservationHref }: { storeName: string; links: MenuItem[]; reservationHref: string | null }) {
  const half = Math.ceil(links.length / 2);
  const start = links.slice(0, half);
  const end = links.slice(half);
  return (
    <header className="site-header" data-scrolled="false">
      <div className="header-inner">
        <ModalLink hash={MODAL_HASHES.menu} className="header-icon-btn menu-toggle" aria-label="Ouvrir le menu" data-track="header_menu">
          <MenuIcon />
        </ModalLink>
        <MobileMenuToggle />
        <nav className="header-nav" aria-label="Navigation principale">
          <ul className="header-links header-links--start">
            {start.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
          <Link href={PUBLIC_ROUTES.home} className="brand" aria-label={`${storeName} — accueil`} data-mm-close="" data-track="header_logo">
            {/* Monogramme sans fond (or seul), dérivé de public/brand/icon-512.png. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark-transparent.png" alt="" className="brand-logo" width={176} height={176} />
          </Link>
          <div className="header-end">
            <ul className="header-links header-links--end">
              {end.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
            {reservationHref ? (
              <Link href={reservationHref} className="btn header-cta" data-track="header_reserve">
                <span>
                  Réserver<span className="header-cta__more"> maintenant</span>
                </span>
              </Link>
            ) : null}
            {/* Panier d'achat (v0.21) : à côté de « Réserver », seulement quand la collection est ouverte. */}
            {reservationHref ? <CartButton /> : null}
          </div>
        </nav>
      </div>
      <HeaderScrollState />
    </header>
  );
}
