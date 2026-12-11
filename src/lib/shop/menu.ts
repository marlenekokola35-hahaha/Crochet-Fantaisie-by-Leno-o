import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';

export interface MenuItem {
  label: string;
  href: string;
}

/**
 * Liens du menu plein écran (CDC §17.1). Seules les pages qui EXISTENT sont proposées : un lien vers une page absente mènerait à une 404.
 * Réservation ouverte (défaut) : Accueil, La collection, Comment ça marche, Photographes, Sur mesure, À propos et la page Contact.
 * Réservation fermée : Accueil, À propos et, si un moyen de contact est confirmé, Contact (ancre de l'accueil).
 */
export function buildMenuItems({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Accueil', href: PUBLIC_ROUTES.home }];
  if (reservationEnabled) {
    items.push({ label: 'La collection', href: COLLECTION_PATH });
    items.push({ label: 'Comment ça marche', href: '/comment-ca-marche' });
    items.push({ label: 'Photographes', href: '/photographes' });
    items.push({ label: 'Sur mesure', href: '/sur-mesure' });
  }
  items.push({ label: 'À propos', href: PUBLIC_ROUTES.about });
  if (reservationEnabled) items.push({ label: 'Contact', href: '/contact' });
  else if (showContact) items.push({ label: 'Contact', href: '/#contact' });
  return items;
}

/**
 * Liens de l'en-tête sur ordinateur (demande du 10 déc. 2026) : À propos, Collection, Photographes, Contact, dans cet ordre, mêmes
 * chemins que le menu. Réservation fermée : les pages de la location n'existent pas ; Contact devient l'ancre de l'accueil s'il y a un
 * moyen de contact confirmé.
 */
export function buildHeaderLinks({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const links: MenuItem[] = [{ label: 'À propos', href: PUBLIC_ROUTES.about }];
  if (reservationEnabled) {
    links.push({ label: 'Collection', href: COLLECTION_PATH });
    links.push({ label: 'Photographes', href: '/photographes' });
    links.push({ label: 'Contact', href: '/contact' });
  } else if (showContact) {
    links.push({ label: 'Contact', href: '/#contact' });
  }
  return links;
}
