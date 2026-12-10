// Suggestions de commune et de quartier du formulaire de réservation. Fonctions pures : la liste vient de
// `src/content/delivery-areas.ts` et peut être vide (saisie libre).

export interface DeliveryAreaLike {
  commune: string;
  neighborhoods: readonly string[];
}

/** Comparaison sans accents ni majuscules, espaces retirés (« bouake » retrouve « Bouaké »). */
const key = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

const unique = (values: readonly string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const k = key(value);
    if (k === '' || seen.has(k)) continue;
    seen.add(k);
    result.push(value);
  }
  return result;
};

/** Noms des communes proposées, dans l'ordre de la liste, sans doublon. */
export function communeSuggestions(areas: readonly DeliveryAreaLike[]): string[] {
  return unique(areas.map((area) => area.commune));
}

/**
 * Quartiers proposés : ceux de la commune saisie quand elle correspond à une commune de la liste ; sinon (commune vide ou inconnue)
 * tous les quartiers de la liste, pour ne jamais bloquer la cliente.
 */
export function neighborhoodSuggestions(areas: readonly DeliveryAreaLike[], commune: string): string[] {
  const wanted = key(commune);
  const match = wanted === '' ? undefined : areas.find((area) => key(area.commune) === wanted);
  const source = match ? match.neighborhoods : areas.flatMap((area) => area.neighborhoods);
  return unique(source);
}
