// Favoris du visiteur (v0.47) : il n'y a pas de compte client, la liste vit dans le navigateur (localStorage), appareil par appareil.
export const FAVORITES_KEY = 'cf-favoris';
export const MAX_FAVORITES = 200;

/** Lit la valeur enregistrée sans jamais lever d'erreur : une valeur absente, illisible ou d'un autre format donne une liste vide. */
export function parseFavorites(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 120))].slice(0, MAX_FAVORITES);
  } catch {
    return [];
  }
}

/** Ajoute (en tête) ou retire un favori, sans modifier la liste reçue. */
export function toggleFavorite(list: readonly string[], slug: string): string[] {
  return list.includes(slug) ? list.filter((item) => item !== slug) : [slug, ...list].slice(0, MAX_FAVORITES);
}
