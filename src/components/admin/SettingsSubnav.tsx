'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ADMIN_PASSWORD_PATH } from '@/lib/constants/auth';

// Sous-navigation des réglages : la page « Boutique » (coordonnées, réseaux) existe depuis Meëra ; « Location » et « Paiements » sont ajoutées
// par les étapes 6 et 7. Affichée par `parametres/layout.tsx` au-dessus de chacune de ces pages, sans modifier la page d'origine.
// « Mot de passe » est la page `/admin/mot-de-passe` (qui affiche elle-même cette barre) : son lien a quitté le tiroir du compte.

const ITEMS = [
  { href: '/admin/parametres', label: 'Boutique', exact: true },
  { href: '/admin/parametres/location', label: 'Location', exact: false },
  { href: '/admin/parametres/paiements', label: 'Paiements', exact: false },
  { href: ADMIN_PASSWORD_PATH, label: 'Mot de passe', exact: false },
] as const;

export function SettingsSubnav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections des paramètres">
      <ul className="settings-subnav">
        {ITEMS.map((item) => {
          const current = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={current ? 'page' : undefined}>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
