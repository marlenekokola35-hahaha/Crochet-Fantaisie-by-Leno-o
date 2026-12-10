import { describe, expect, it } from 'vitest';
import { DELIVERY_AREAS } from '@/content/delivery-areas';
import { communeSuggestions, neighborhoodSuggestions } from '@/lib/rental/delivery-areas';

// Données fictives : la vraie liste (communes et quartiers de Bouaké) est à fournir par Leno'o.
const AREAS = [
  { commune: 'Commune A', neighborhoods: ['Quartier 1', 'Quartier 2'] },
  { commune: 'Commune B', neighborhoods: ['Quartier 3', 'Quartier 1'] },
];

describe('suggestions de commune', () => {
  it('liste les communes dans l’ordre, sans doublon', () => {
    expect(communeSuggestions(AREAS)).toEqual(['Commune A', 'Commune B']);
    expect(communeSuggestions([...AREAS, { commune: 'commune a', neighborhoods: [] }])).toEqual(['Commune A', 'Commune B']);
  });

  it('une liste vide donne aucune suggestion (saisie libre)', () => {
    expect(communeSuggestions([])).toEqual([]);
  });
});

describe('suggestions de quartier', () => {
  it('propose les quartiers de la commune saisie', () => {
    expect(neighborhoodSuggestions(AREAS, 'Commune A')).toEqual(['Quartier 1', 'Quartier 2']);
    expect(neighborhoodSuggestions(AREAS, 'Commune B')).toEqual(['Quartier 3', 'Quartier 1']);
  });

  it('ignore la casse, les accents et les espaces autour', () => {
    const accented = [{ commune: 'Éclair', neighborhoods: ['Koko'] }];
    expect(neighborhoodSuggestions(accented, '  eclair ')).toEqual(['Koko']);
  });

  it('commune vide ou inconnue : tous les quartiers, sans doublon (jamais bloquant)', () => {
    expect(neighborhoodSuggestions(AREAS, '')).toEqual(['Quartier 1', 'Quartier 2', 'Quartier 3']);
    expect(neighborhoodSuggestions(AREAS, 'Autre commune')).toEqual(['Quartier 1', 'Quartier 2', 'Quartier 3']);
  });

  it('une liste vide donne aucune suggestion', () => {
    expect(neighborhoodSuggestions([], 'Commune A')).toEqual([]);
  });
});

describe('liste fournie avec le site', () => {
  it('a la bonne forme (vide tant que Leno’o n’a pas donné la liste)', () => {
    for (const area of DELIVERY_AREAS) {
      expect(area.commune.trim().length).toBeGreaterThan(0);
      expect(area.neighborhoods.length).toBeGreaterThan(0);
    }
  });
});
