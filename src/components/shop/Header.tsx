import Link from 'next/link';
import { MODAL_HASHES, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { ModalLink } from './ModalLink';

function MenuIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M3 11h24M3 19h24" />
    </svg>
  );
}

/**
 * En-tête (CDC §17.1) : barre translucide fixe, menu (deux traits) à gauche, logo (icône) au centre.
 * Le menu est un modal ; il n'y a plus de panier en V1 (vente fermée, CDC D-03).
 */
export function Header({ storeName }: { storeName: string }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <ModalLink hash={MODAL_HASHES.menu} className="header-icon-btn menu-toggle" aria-label="Ouvrir le menu">
          <MenuIcon />
        </ModalLink>
        <Link href={PUBLIC_ROUTES.home} className="brand" aria-label={`${storeName} — accueil`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/icon-192.png" alt="" className="brand-logo" width={40} height={40} />
        </Link>
      </div>
    </header>
  );
}
