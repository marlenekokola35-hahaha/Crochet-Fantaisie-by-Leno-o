'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { SALES_ENABLED } from '@/lib/constants/features';

/**
 * Navigation du back-office. Deux présentations du même menu (la feuille de style en affiche une seule selon l'écran) :
 * - « side » : barre latérale (ordinateur, ≥ 900 px), entrées regroupées sous de petits titres, repliable en rail d'icônes ;
 * - « tabs » : barre flottante en bas (téléphone et tablette) : une seule rangée, icônes seules sur petit écran.
 */
type Variant = 'side' | 'tabs';

const ICON_PROPS = {
  className: 'admin-nav-icon',
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

const ICONS: Record<string, ReactNode> = {
  dashboard: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </svg>
  ),
  orders: (
    <svg {...ICON_PROPS}>
      <path d="M5.5 8h13l1 12.5h-15L5.5 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  ),
  customers: (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="8" r="3.75" />
      <path d="M4.5 20.5c.6-3.8 3.7-6 7.5-6s6.9 2.2 7.5 6" />
    </svg>
  ),
  products: (
    <svg {...ICON_PROPS}>
      <path d="M3.5 12.2V4.5h7.7l9.3 9.3-7.7 7.7-9.3-9.3Z" />
      <circle cx="7.9" cy="8.9" r="1.1" />
    </svg>
  ),
  delivery: (
    <svg {...ICON_PROPS}>
      <path d="M3 6.5h11v9H3z" />
      <path d="M14 9.5h3.8l3.2 3.2v2.8H14" />
      <circle cx="7.5" cy="17.5" r="1.7" />
      <circle cx="17.5" cy="17.5" r="1.7" />
    </svg>
  ),
  infrastructure: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="4.5" width="17" height="6" rx="1.6" />
      <rect x="3.5" y="13.5" width="17" height="6" rx="1.6" />
      <path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6" />
    </svg>
  ),
  analytics: (
    <svg {...ICON_PROPS}>
      <path d="M4.5 20V11" />
      <path d="M10 20V5" />
      <path d="M15.5 20v-6.5" />
      <path d="M21 20H3" />
    </svg>
  ),
  settings: (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" />
    </svg>
  ),
  reservations: (
    <svg {...ICON_PROPS}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8 3v3M16 3v3M4 9.5h16" />
      <path d="m9 15 2 2 4-4.5" />
    </svg>
  ),
  planning: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
      <path d="M3.5 9.5h17M9 4.5v16M14.5 4.5v16" />
    </svg>
  ),
  creations: (
    <svg {...ICON_PROPS}>
      <path d="M12 3.5 14 9l5.5.4-4.2 3.6 1.4 5.5L12 15.5 7.3 18.5l1.4-5.5L4.5 9.4 10 9l2-5.5Z" />
    </svg>
  ),
  videos: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <path d="m10.2 9.2 4.6 2.8-4.6 2.8V9.2Z" />
    </svg>
  ),
  newsletter: (
    <svg {...ICON_PROPS}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4 7.5 8 5.8 8-5.8" />
    </svg>
  ),
  feedback: (
    <svg {...ICON_PROPS}>
      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.4c0 5.5-7.5 10.1-7.5 10.1Z" />
    </svg>
  ),
  messages: (    <svg {...ICON_PROPS}>
      <path d="M4.5 5.5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H12l-4.5 3.5V17h-3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z" />
      <path d="M8 10h8M8 13h5" />
    </svg>
  ),
  categories: (
    <svg {...ICON_PROPS}>
      <path d="m12 3.5 8.5 4.6-8.5 4.6-8.5-4.6L12 3.5Z" />
      <path d="m3.5 12.2 8.5 4.6 8.5-4.6" />
      <path d="m3.5 16.3 8.5 4.6 8.5-4.6" />
    </svg>
  ),
};

/**
 * `group` : petit titre affiché au-dessus de la première entrée de chaque groupe dans la barre latérale, et un onglet par groupe sur téléphone.
 * Les entrées d'un même groupe doivent se suivre dans la liste. « Paramètres » n'est pas ici : il est dans le tiroir du compte (AdminAccount).
 */
const ITEMS = [
  // Écran « Aujourd'hui » (CDC §7.1, étape 6) : ce qui demande une action, du plus urgent au moins urgent.
  { href: '/admin', label: 'Aujourd’hui', short: 'Aujourd’hui', exact: true, icon: 'dashboard', ownerOnly: false, salesOnly: false, group: 'Location' },
  { href: '/admin/reservations', label: 'Réservations', short: 'Locations', exact: false, icon: 'reservations', ownerOnly: false, salesOnly: false, group: 'Location' },
  { href: '/admin/calendrier', label: 'Calendrier', short: 'Calendrier', exact: false, icon: 'planning', ownerOnly: false, salesOnly: false, group: 'Location' },
  // Commandes de création : un parcours distinct de la location (RM-53).
  { href: '/admin/creations', label: 'Créations', short: 'Créations', exact: false, icon: 'creations', ownerOnly: false, salesOnly: false, group: 'Location' },
  // Catalogue de location : les robes et leurs exemplaires (CDC §7.1).
  { href: '/admin/robes', label: 'Robes', short: 'Robes', exact: false, icon: 'products', ownerOnly: false, salesOnly: false, group: 'Location' },
  // Les clientes de la location : fiches, historique des réservations.
  { href: '/admin/clients', label: 'Clients', short: 'Clients', exact: false, icon: 'customers', ownerOnly: false, salesOnly: false, group: 'Location' },
  // Échanges : les messages des clientes (la pastille du menu compte ceux qui sont « Nouveau »).
  { href: '/admin/messages', label: 'Messages', short: 'Messages', exact: false, icon: 'messages', ownerOnly: false, salesOnly: false, group: 'Échanges' },
  { href: '/admin/retours', label: 'Retours', short: 'Retours', exact: false, icon: 'feedback', ownerOnly: false, salesOnly: false, group: 'Échanges' },
  // Vente en ligne de la boutique d'origine : code conservé pour la V2 (D-03), entrées masquées tant que NEXT_PUBLIC_SALES_ENABLED n'est pas à 1.
  { href: '/admin/commandes', label: 'Commandes', short: 'Commandes', exact: false, icon: 'orders', ownerOnly: false, salesOnly: true, group: 'Ventes' },
  { href: '/admin/produits', label: 'Produits', short: 'Produits', exact: false, icon: 'products', ownerOnly: false, salesOnly: true, group: 'Catalogue' },
  { href: '/admin/categories', label: 'Catégories', short: 'Catégories', exact: false, icon: 'categories', ownerOnly: false, salesOnly: true, group: 'Catalogue' },
  // Inscrites au teaser : numéros de téléphone, donc réservé à la propriétaire.
  { href: '/admin/liste-attente', label: 'Liste d’attente', short: 'Attente', exact: false, icon: 'customers', ownerOnly: true, salesOnly: false, group: 'Boutique' },
  // Vidéos et liens (lot D) : accueil, fiches robes, commandes de création.
  { href: '/admin/videos', label: 'Vidéos', short: 'Vidéos', exact: false, icon: 'videos', ownerOnly: false, salesOnly: false, group: 'Boutique' },
  // Abonnées à la newsletter (lot F) : adresses e-mail, donc réservé à la propriétaire.
  { href: '/admin/newsletter', label: 'Newsletter', short: 'Lettre', exact: false, icon: 'newsletter', ownerOnly: true, salesOnly: false, group: 'Boutique' },
  { href: '/admin/temoignages', label: 'Témoignages', short: 'Captures', exact: false, icon: 'newsletter', ownerOnly: false, salesOnly: false, group: 'Boutique' },
  { href: '/admin/promotions', label: 'Promotions', short: 'Promos', exact: false, icon: 'newsletter', ownerOnly: true, salesOnly: false, group: 'Boutique' },
  { href: '/admin/livraison', label: 'Livraison', short: 'Livraison', exact: false, icon: 'delivery', ownerOnly: true, salesOnly: false, group: 'Boutique' },
  // Statistiques de visites : réservées à la propriétaire (cahier §7.6).
  { href: '/admin/analytics', label: 'Analytics', short: 'Stats', exact: false, icon: 'analytics', ownerOnly: true, salesOnly: false, group: 'Surveillance' },
  // Consommation des services gratuits (Neon, Cloudinary, Resend) : réservée à la propriétaire (lot H).
  { href: '/admin/infrastructure', label: 'Infrastructure', short: 'Infra', exact: false, icon: 'infrastructure', ownerOnly: true, salesOnly: false, group: 'Surveillance' },
] as const;

/** Pastille de comptage : le nombre est écrit (jamais la couleur seule) et annoncé aux lecteurs d'écran par le texte caché qui suit. */
function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <>
      <span className="admin-nav-badge" aria-hidden="true">
        {count > 99 ? '99+' : count}
      </span>
      <span className="visually-hidden"> ({count} à lire)</span>
    </>
  );
}

export function AdminNav({ variant = 'side', isOwner = false, badges = {} }: { variant?: Variant; isOwner?: boolean; /** Nombre à afficher en pastille, par adresse d'entrée (ex. `/admin/messages`). */ badges?: Record<string, number> }) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => (isOwner || !item.ownerOnly) && (SALES_ENABLED || !item.salesOnly));
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setOpen(null), [pathname]);
  const current = (item: (typeof items)[number]) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));
  const badgeOf = (item: (typeof items)[number]) => badges[item.href] ?? 0;

  // Téléphone (repris de Meëra) : un onglet par groupe ; un appui ouvre ses écrans au-dessus, un second les referme.
  if (variant === 'tabs') {
    const groups = [...new Set(items.map((item) => item.group))];
    return (
      <nav aria-label="Navigation du back-office" className="admin-nav admin-nav-tabs">
        {groups.map((group, i) => (
          <ul key={group} id={`onglet-${i}`} className="admin-nav-sheet" hidden={open !== group}>
            {items.filter((item) => item.group === group).map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={current(item) ? 'page' : undefined} onClick={() => setOpen(null)}>
                  {ICONS[item.icon]}
                  <span>{item.label}</span>
                  <Badge count={badgeOf(item)} />
                </Link>
              </li>
            ))}
          </ul>
        ))}
        <ul className="admin-nav-groups" style={{ '--tabs-count': groups.length } as CSSProperties}>
          {groups.map((group, i) => (
            <li key={group}>
              <button type="button" aria-expanded={open === group} aria-controls={`onglet-${i}`} data-current={items.some((item) => item.group === group && current(item))} onClick={() => setOpen(open === group ? null : group)}>
                {ICONS[items.find((item) => item.group === group)!.icon]}
                {group}
                <Badge count={items.filter((item) => item.group === group).reduce((sum, item) => sum + badgeOf(item), 0)} />
              </button>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Navigation du back-office" className={`admin-nav admin-nav-${variant}`}>
      <ul>
        {items.map((item, index) => {
          const isCurrent = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const startsGroup = variant === 'side' && items[index - 1]?.group !== item.group;
          return (
            <li key={item.href}>
              {startsGroup && (
                <span className="admin-nav-group" aria-hidden="true">
                  {item.group}
                </span>
              )}
              {/* Sur petit écran la barre du bas n'affiche que les icônes : le nom complet reste lu et visible au survol. */}
              <Link href={item.href} aria-current={isCurrent ? 'page' : undefined} aria-label={badgeOf(item) > 0 ? `${item.label} (${badgeOf(item)} à lire)` : item.label} title={item.label}>
                {ICONS[item.icon]}
                <span>{item.label}</span>
                {badgeOf(item) > 0 && (
                  <span className="admin-nav-badge" aria-hidden="true">
                    {badgeOf(item) > 99 ? '99+' : badgeOf(item)}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
