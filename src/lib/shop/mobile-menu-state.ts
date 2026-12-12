// État du menu mobile (meilleur_menu.html), partagé entre le bouton (dans l'en-tête) et le panneau (en dehors de l'en-tête :
// un élément `fixed` posé DANS l'en-tête serait rogné par son flou d'arrière-plan). Même mécanisme que `modal-state.ts`.

type Listener = () => void;

let open = false;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((listener) => listener());

export function subscribeToMobileMenu(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isMobileMenuOpen = (): boolean => open;

export function setMobileMenu(next: boolean): void {
  if (open === next) return;
  open = next;
  emit();
}

export const toggleMobileMenu = (): void => setMobileMenu(!open);

/** Largeur à partir de laquelle l'ancien menu (rideaux, à droite) reprend la main. Doit rester égale à la requête de mobile-menu.css. */
export const MOBILE_MENU_MAX_WIDTH = 699;

/** Numérotation des liens : « 01/ », « 02/ »… */
export const menuNumber = (index: number): string => `${String(index + 1).padStart(2, '0')}/`;
