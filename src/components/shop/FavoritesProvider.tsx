'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { FAVORITES_KEY, parseFavorites, toggleFavorite } from '@/lib/shop/favorites';

interface FavoritesValue {
  slugs: readonly string[];
  count: number;
  /** Faux tant que la liste du navigateur n'est pas lue : le serveur et le premier affichage restent identiques. */
  hydrated: boolean;
  has: (slug: string) => boolean;
  toggle: (slug: string) => void;
}

// Hors fournisseur (tests, pages isolées) : liste vide, les boutons ne font rien plutôt que de planter.
const FavoritesContext = createContext<FavoritesValue>({ slugs: [], count: 0, hydrated: false, has: () => false, toggle: () => undefined });

export const useFavorites = () => useContext(FavoritesContext);

/**
 * Favoris du visiteur (v0.47). Il n'y a pas de compte client : la liste (les liens des robes) est gardée dans le localStorage du navigateur,
 * appareil par appareil. Elle est lue après l'affichage ; un navigateur qui bloque le stockage garde la liste le temps de la visite.
 */
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(FAVORITES_KEY);
    } catch {
      /* stockage bloqué : liste vide, gardée en mémoire */
    }
    setSlugs(parseFavorites(raw));
    setHydrated(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === FAVORITES_KEY) setSlugs(parseFavorites(event.newValue)); // un autre onglet a modifié la liste
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(slugs));
    } catch {
      /* stockage bloqué ou plein : on garde la liste en mémoire */
    }
  }, [slugs, hydrated]);

  const toggle = useCallback((slug: string) => setSlugs((current) => toggleFavorite(current, slug)), []);
  const value = useMemo<FavoritesValue>(() => ({ slugs, count: slugs.length, hydrated, has: (slug) => slugs.includes(slug), toggle }), [slugs, hydrated, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
