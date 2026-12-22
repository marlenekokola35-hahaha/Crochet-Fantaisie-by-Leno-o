import type { Garment } from './garment';

// Recherche, filtres et tri de la page collection (v0.47). Fonctions pures : testées sans navigateur.
export type DressSort = 'new' | 'asc' | 'desc';

export interface FilterableDress {
  name: string;
  reference: string | null;
  price24h: number | null;
  colorHex: string | null;
  garment?: Garment;
  isNew?: boolean;
  sizeLabels?: readonly string[];
  category: { name: string } | null;
  availability: { reserved: boolean };
}

export interface DressFilters {
  query: string;
  garment: Garment | '';
  size: string;
  color: string;
  availableOnly: boolean;
  /** Plafond du prix de location pour 24 h (FCFA) ; null = aucun. */
  maxPrice: number | null;
  sort: DressSort;
}

export const EMPTY_FILTERS: DressFilters = { query: '', garment: '', size: '', color: '', availableOnly: false, maxPrice: null, sort: 'new' };

/** Minuscules sans accents : « robe écrue » se trouve en tapant « ecrue ». */
export const normalizeText = (value: string): string => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function filterDresses<T extends FilterableDress>(dresses: readonly T[], filters: DressFilters): T[] {
  const query = normalizeText(filters.query);
  const kept = dresses.filter((dress) => {
    if (query && !normalizeText(`${dress.name} ${dress.reference ?? ''} ${dress.category?.name ?? ''}`).includes(query)) return false;
    if (filters.garment && (dress.garment ?? 'DRESS') !== filters.garment) return false;
    if (filters.size && !(dress.sizeLabels ?? []).includes(filters.size)) return false;
    if (filters.color && dress.colorHex?.toUpperCase() !== filters.color.toUpperCase()) return false;
    if (filters.availableOnly && dress.availability.reserved) return false;
    if (filters.maxPrice !== null && (dress.price24h === null || dress.price24h > filters.maxPrice)) return false;
    return true;
  });
  if (filters.sort === 'new') return [...kept].sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew))); // tri stable : l'ordre choisi par Leno'o est conservé
  const price = (dress: T) => dress.price24h ?? Number.POSITIVE_INFINITY;
  return [...kept].sort((a, b) => (filters.sort === 'asc' ? price(a) - price(b) : (b.price24h ?? -1) - (a.price24h ?? -1)));
}

/** Nombre de filtres actifs (hors tri) : affiché sur le bouton « Filtrer ». */
export const activeFilterCount = (filters: DressFilters): number =>
  [filters.garment, filters.size, filters.color, filters.availableOnly, filters.maxPrice !== null].filter(Boolean).length;
