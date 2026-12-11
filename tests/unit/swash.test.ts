import { describe, expect, it } from 'vitest';
import { autoSwash, plainSwash } from '@/lib/shop/swash';

// Lettres calligraphiées des titres (v0.16) : une ou deux par titre, jamais en début ou fin de mot, toujours au même endroit.
const marks = (text: string) => (text.match(/\{[^{}]\}/g) ?? []).length;

describe('autoSwash', () => {
  it('une lettre pour un titre court, deux pour un titre de 12 lettres ou plus', () => {
    expect(marks(autoSwash('Robes'))).toBe(1);
    expect(marks(autoSwash('Conditions de location'))).toBe(2);
  });
  it('jamais la première ni la dernière lettre d’un mot, jamais I, J ni une lettre accentuée', () => {
    for (const title of ['Robes', 'Création', 'Politique de confidentialité', 'Livraison et retour', 'Mentions légales', 'Aide']) {
      const out = autoSwash(title);
      for (const match of out.matchAll(/\{([^{}])\}/g)) {
        const index = match.index ?? 0;
        expect(/\p{L}/u.test(out[index - 1] ?? '')).toBe(true);
        expect(/\p{L}/u.test(out[index + 3] ?? '')).toBe(true);
        expect(/^[A-HK-Za-hk-z]$/.test(match[1]!)).toBe(true);
      }
      expect(plainSwash(out)).toBe(title);
    }
  });
  it('déterministe, respecte un titre déjà orné, laisse les titres trop courts', () => {
    expect(autoSwash('La collection')).toBe(autoSwash('La collection'));
    expect(autoSwash('Bou{a}ké')).toBe('Bou{a}ké');
    expect(autoSwash('FAQ')).toBe('FAQ');
  });
});
