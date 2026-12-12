import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';

/** Le bloc « Contact » de l'accueil (section `id="contact"` de FinalCta). */
export const CONTACT_ANCHOR = '/#contact';
const HOME_CONTACT_PATH = CONTACT_ANCHOR;

export interface MenuItem {
  label: string;
  href: string;
}

/**
 * Liens du menu plein écran (CDC §17.1). Seules les pages qui EXISTENT sont proposées : un lien vers une page absente mènerait à une 404.
 * Réservation ouverte (défaut) : Accueil, La collection, Comment ça marche, Sur mesure, À propos et Contact (section de l'accueil).
 * Réservation fermée : Accueil, À propos et, si un moyen de contact est confirmé, Contact (ancre de l'accueil).
 */
export function buildMenuItems({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Accueil', href: PUBLIC_ROUTES.home }];
  if (reservationEnabled) {
    items.push({ label: 'La collection', href: COLLECTION_PATH });
    items.push({ label: 'Comment ça marche', href: '/comment-ca-marche' });
    items.push({ label: 'Sur mesure', href: '/sur-mesure' });
  }
  items.push({ label: 'À propos', href: PUBLIC_ROUTES.about });
  if (reservationEnabled || showContact) items.push({ label: 'Contact', href: HOME_CONTACT_PATH });
  return items;
}

/**
 * Liens de l'en-tête sur ordinateur (12 déc. 2026) : À propos, Collection, Contact (section de l'accueil), suivis du bouton
 * « Réserver maintenant » posé par `Header`. Réservation fermée : Contact n'apparaît que s'il y a un moyen de contact confirmé.
 */
export function buildHeaderLinks({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const links: MenuItem[] = [{ label: 'À propos', href: PUBLIC_ROUTES.about }];
  if (reservationEnabled) links.push({ label: 'Collection', href: COLLECTION_PATH });
  if (reservationEnabled || showContact) links.push({ label: 'Contact', href: HOME_CONTACT_PATH });
  return links;
}
