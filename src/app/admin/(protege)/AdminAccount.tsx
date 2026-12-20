import Link from 'next/link';
import { ADMIN_PASSWORD_PATH } from '@/lib/constants/auth';
import { ADMIN_ORDERS_EXPORT_PATH } from '@/lib/constants/orders-export';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { menuNumber } from '@/lib/shop/mobile-menu-state';
import { ADMIN_CUSTOMER_DATA_PATH } from '@/lib/constants/retention';
import { LogoutButton } from './LogoutButton';

interface AdminAccountProps {
  name: string;
  isOwner: boolean;
  /** `menu` : menu de la barre latérale (ordinateur), avec la déconnexion. `drawer` : tiroir plein écran du téléphone, liens numérotés comme le menu de la landing (la déconnexion est dans le pied du tiroir). */
  variant?: 'menu' | 'drawer';
}

/** Réglages de la boutique (propriétaire seulement) : ils ont quitté le menu de navigation pour le tiroir du compte. Le mot de passe est un onglet de cette page. */
const SETTINGS_PATH = '/admin/parametres';

const EXTERNAL_ICON = (
  <svg className="admin-drawer-ext" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

/** Nom du compte, liens d'administration et déconnexion : affiché dans le menu latéral (ordinateur) et dans le tiroir du compte (téléphone). */
export function AdminAccount({ name, isOwner, variant = 'menu' }: AdminAccountProps) {
  if (variant === 'drawer') {
    const links = [
      { href: PUBLIC_ROUTES.home as string, label: 'Voir la boutique', external: true },
      ...(isOwner
        ? [
            { href: ADMIN_ORDERS_EXPORT_PATH as string, label: 'Export des commandes', external: false },
            { href: ADMIN_CUSTOMER_DATA_PATH as string, label: 'Données clients', external: false },
          ]
        : []),
      // La propriétaire change son mot de passe depuis « Paramètres » ; le compte « Équipe » n'a pas accès aux paramètres, il garde donc ce lien.
      isOwner ? { href: SETTINGS_PATH as string, label: 'Paramètres', external: false } : { href: ADMIN_PASSWORD_PATH as string, label: 'Mot de passe', external: false },
    ];
    return (
      <div className="admin-account admin-account--drawer">
        <p className="admin-drawer-who admin-drawer-rise">
          <span className="admin-drawer-name">{name}</span>
          <span className="admin-drawer-role">{isOwner ? 'Propriétaire' : 'Équipe'}</span>
        </p>
        <ul className="admin-drawer-links">
          {links.map((link, index) => (
            <li key={link.href} className="admin-drawer-mask">
              <Link className="admin-drawer-link" href={link.href} {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span className="admin-drawer-num" aria-hidden="true">
                  {menuNumber(index)}
                </span>
                {link.label}
                {link.external && (
                  <>
                    {EXTERNAL_ICON}
                    <span className="visually-hidden">(s’ouvre dans un nouvel onglet)</span>
                  </>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="admin-account">
      <p className="admin-account-name">
        {name}
        <span className="admin-account-role">{isOwner ? 'Propriétaire' : 'Équipe'}</span>
      </p>
      <ul className="admin-account-links">
        <li>
          <Link href={PUBLIC_ROUTES.home} target="_blank" rel="noopener noreferrer">
            Voir la boutique
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
            <span className="visually-hidden">(s’ouvre dans un nouvel onglet)</span>
          </Link>
        </li>
        {isOwner && (
          <li>
            <Link href={ADMIN_ORDERS_EXPORT_PATH}>Export des commandes</Link>
          </li>
        )}
        {isOwner && (
          <li>
            <Link href={ADMIN_CUSTOMER_DATA_PATH}>Données clients</Link>
          </li>
        )}
        <li>{isOwner ? <Link href={SETTINGS_PATH}>Paramètres</Link> : <Link href={ADMIN_PASSWORD_PATH}>Mot de passe</Link>}</li>
      </ul>
      <LogoutButton />
    </div>
  );
}
