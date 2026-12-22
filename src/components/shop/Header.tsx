import Link from 'next/link';
import { splitHeaderLinks, type MenuItem } from '@/lib/shop/menu';
import { MODAL_HASHES, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { CartButton } from './CartButton';
import { FavoritesLink } from './FavoritesLink';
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
 * En-tête (maquette de référence, 10 déc. 2026 ; disposition du 13 déc. 2026) : FIXE en haut et SANS FOND, en haut de la page comme après défilement (thème : theme-vert.css).
 * Un seul logo pour tout le site : le monogramme sans fond.
 * Ordinateur : logo toujours en haut au centre ; « À propos » (et « Collection ») en haut à gauche, tout à gauche ; « Comment ça marche » en bas à gauche et « Contact » en bas
 * à droite, fixes à l'écran ; « Réserver maintenant » et le panier en haut à droite. Arrivés au pied de page, tous disparaissent et le logo vient se poser dans le pied de page.
 * Téléphone : logo tout à gauche ; à droite, « Réserver », le panier puis le bouton du menu (deux traits) ; les liens sont dans le menu plein écran.
 * Les liens viennent de `buildHeaderLinks` : seules les pages qui existent sont proposées.
 */
export function Header({ storeName, links, reservationHref }: { storeName: string; links: MenuItem[]; reservationHref: string | null }) {
  const { topStart, bottomStart, bottomEnd } = splitHeaderLinks(links);
  const renderLinks = (items: MenuItem[]) => items.map((link) => (
    <li key={link.href}>
      <Link href={link.href}>{link.label}</Link>
    </li>
  ));
  return (
    <header className="site-header" data-scrolled="false">
      <div className="header-inner">
        <nav className="header-nav" aria-label="Navigation principale">
          <ul className="header-links header-links--start">{renderLinks(topStart)}</ul>
          <Link href={PUBLIC_ROUTES.home} className="brand" aria-label={`${storeName} — accueil`} data-mm-close="" data-track="header_logo">
            {/* Monogramme sans fond (or seul), dérivé de public/brand/icon-512.png. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark-transparent.png" alt="" className="brand-logo" width={176} height={176} />
          </Link>
          <div className="header-end">
            {/* Panier d'achat (v0.21) : seulement quand la collection est ouverte. */}
            {reservationHref ? <FavoritesLink /> : null}
            {reservationHref ? <CartButton /> : null}
            {/* Boutons du menu, à droite à côté du panier (13 déc. 2026) : deux traits sous 700 px (menu plein écran), ancien menu à rideaux de 700 à 960 px ; aucun sur ordinateur. */}
            <ModalLink hash={MODAL_HASHES.menu} className="header-icon-btn menu-toggle" aria-label="Ouvrir le menu" data-track="header_menu">
              <MenuIcon />
            </ModalLink>
            <MobileMenuToggle />
            {/* « Réserver » en dernier : après les favoris, le panier et le menu. */}
            {reservationHref ? (
              <Link href={reservationHref} className="btn header-cta" data-track="header_reserve">
                <span>
                  Réserver<span className="header-cta__more"> maintenant</span>
                </span>
              </Link>
            ) : null}
          </div>
          {/* Liens fixes du bas (ordinateur) : sortis du flux de l'en-tête par le CSS (position fixe), mais dans l'en-tête pour disparaître avec lui au pied de page. */}
          {bottomStart.length > 0 && <ul className="header-links header-links--bottom-start">{renderLinks(bottomStart)}</ul>}
          {bottomEnd.length > 0 && <ul className="header-links header-links--bottom-end">{renderLinks(bottomEnd)}</ul>}
        </nav>
      </div>
      <HeaderScrollState />
    </header>
  );
}
