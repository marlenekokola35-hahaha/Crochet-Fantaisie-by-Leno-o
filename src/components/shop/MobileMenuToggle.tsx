'use client';

import { useSyncExternalStore } from 'react';
import { isMobileMenuOpen, subscribeToMobileMenu, toggleMobileMenu } from '@/lib/shop/mobile-menu-state';

/** Bouton du menu mobile : deux traits qui deviennent une croix (le dessin est en CSS, voir mobile-menu.css). Visible sous 700 px seulement. */
export function MobileMenuToggle() {
  const open = useSyncExternalStore(subscribeToMobileMenu, isMobileMenuOpen, () => false);
  return (
    <button type="button" className="mm-toggle" aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} aria-controls="menu-mobile" onClick={toggleMobileMenu} data-track="header_menu">
      <span className="mm-line mm-line-1" />
      <span className="mm-line mm-line-2" />
    </button>
  );
}
