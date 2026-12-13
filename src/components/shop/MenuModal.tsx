'use client';

import Link from 'next/link';
import { MODAL_HASHES } from '@/lib/constants/routes';
import type { MenuItem } from '@/lib/shop/menu';
import type { SocialLink } from '@/lib/shop/socials';
import { CurtainModal } from './CurtainModal';
import { useModal } from './useModal';

interface MenuModalProps {
  storeName: string;
  items: readonly MenuItem[];
  socials: readonly SocialLink[];
}

/**
 * Menu plein écran (CDC §17.1) : mécanisme commun des modals (CurtainModal), liens en grand,
 * réseaux écrits en lettres en pied (WhatsApp, Instagram, TikTok, Facebook). Pas de panier en V1.
 */
export function MenuModal({ storeName, items, socials }: MenuModalProps) {
  const { close } = useModal(MODAL_HASHES.menu);

  return (
    <CurtainModal hash={MODAL_HASHES.menu} title={storeName} logoSrc="/brand/logo-mark-transparent.png" logoLabel={storeName} ariaLabel="Menu" closeLabel="Fermer le menu" className="menu-dialog">
      <nav aria-label="Menu principal">
        <ul className="menu-list">
          {items.map((item) => (
            <li key={item.href} className="menu-item-wrap">
              <Link className={item.minor ? 'menu-item menu-item--small' : 'menu-item'} href={item.href} onClick={close} data-track="menu_link">
                <span className="menu-item-label">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {socials.length > 0 && (
        <ul className="menu-socials" aria-label="Réseaux sociaux">
          {socials.map((social) => (
            <li key={social.name} data-rise="">
              <a className="menu-social" href={social.href} target="_blank" rel="noopener noreferrer" data-track="social_link">
                {social.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </CurtainModal>
  );
}
