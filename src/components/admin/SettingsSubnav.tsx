'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Sous-navigation des réglages : la page « Boutique » (coordonnées, réseaux) existe depuis Meëra ; « Location » et « Paiements » sont ajoutées
// par les étapes 6 et 7. Affichée par `parametres/layout.tsx` au-dessus de chacune des trois pages, sans modifier la page d'origine.

const ITEMS = [
  { href: '/admin/parametres', label: 'Boutique', exact: true },
  { href: '/admin/parametres/location', label: 'Location', exact: false },
  { href: '/admin/parametres/paiements', label: 'Paiements', exact: false },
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
