import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';

/** Le bloc « Contact » de l'accueil (section `id="contact"` de FinalCta). */
export const CONTACT_ANCHOR = '/#contact';
const HOME_CONTACT_PATH = CONTACT_ANCHOR;

export interface MenuItem {
  label: string;
  href: string;
  /** Lien secondaire : affiché en petit sous la navigation principale (menu du téléphone et menu à rideaux). */
  minor?: boolean;
}

/**
 * Liens du menu plein écran (12 déc. 2026), dans le même ordre que sur ordinateur : Accueil, À propos, Collection, Contact en grand ;
 * puis, en petit, Comment ça marche, Sur mesure et FAQ. Seules les pages qui EXISTENT sont proposées : un lien vers une page absente mènerait à une 404.
 * Réservation fermée : Accueil, À propos et, si un moyen de contact est confirmé, Contact (ancre de l'accueil), sans lien secondaire.
 */
export function buildMenuItems({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Accueil', href: PUBLIC_ROUTES.home }, { label: 'À propos', href: PUBLIC_ROUTES.about }];
  if (reservationEnabled) items.push({ label: 'Collection', href: COLLECTION_PATH });
  if (reservationEnabled || showContact) items.push({ label: 'Contact', href: HOME_CONTACT_PATH });
  if (reservationEnabled) {
    items.push({ label: 'Comment ça marche', href: '/comment-ca-marche', minor: true });
    items.push({ label: 'Sur mesure', href: '/sur-mesure', minor: true });
    items.push({ label: 'FAQ', href: '/faq', minor: true });
  }
  return items;
}

/** Les liens en grand et les liens en petit d'un même menu. */
export function splitMenuItems(items: readonly MenuItem[]): { major: MenuItem[]; minor: MenuItem[] } {
  return { major: items.filter((item) => !item.minor), minor: items.filter((item) => item.minor) };
}

/**
 * Liens de l'en-tête sur ordinateur (12 déc. 2026) : À propos, Collection, Contact (section de l'accueil), suivis du bouton
 * « Réserver maintenant » posé par `Header`. Réservation fermée : Contact n'apparaît que s'il y a un moyen de contact confirmé.
 */
export function buildHeaderLinks({ reservationEnabled, showContact }: { reservationEnabled: boolean; showContact: boolean }): MenuItem[] {
  const links: MenuItem[] = [{ label: 'À propos', href: PUBLIC_ROUTES.about }];
  if (reservationEnabled) links.push({ label: 'Collection', href: COLLECTION_PATH }, { label: 'Comment ça marche', href: '/comment-ca-marche' });
  if (reservationEnabled || showContact) links.push({ label: 'Contact', href: HOME_CONTACT_PATH });
  return links;
}

/** Où chaque lien de l'en-tête se pose sur ordinateur (13 déc. 2026). */
export interface HeaderLinkSlots {
  /** En haut à gauche, tout à gauche : À propos, Collection. */
  topStart: MenuItem[];
  /** En bas à gauche, fixe : Comment ça marche. */
  bottomStart: MenuItem[];
  /** En bas à droite, fixe : Contact. */
  bottomEnd: MenuItem[];
}

/**
 * Répartit les liens de l'en-tête sur ordinateur : logo au centre en haut ; « À propos » (et « Collection ») en haut à gauche ; « Comment ça marche » en bas à gauche,
 * fixe ; « Contact » en bas à droite, fixe ; « Réserver » et le panier restent en haut à droite (posés par `Header`). Tout autre lien reste en haut à gauche.
 */
export function splitHeaderLinks(links: readonly MenuItem[]): HeaderLinkSlots {
  const slots: HeaderLinkSlots = { topStart: [], bottomStart: [], bottomEnd: [] };
  for (const link of links) {
    if (link.href === '/comment-ca-marche') slots.bottomStart.push(link);
    else if (link.href === CONTACT_ANCHOR) slots.bottomEnd.push(link);
    else slots.topStart.push(link);
  }
  return slots;
}
