import { describe, expect, it } from 'vitest';
import { splitLegalTitle } from '@/lib/shop/legal-title';

const joined = (title: string) => splitLegalTitle(title).map((part) => part.text).join('');

describe('titre des pages légales', () => {
  it('met le mot de liaison en italique', () => {
    expect(splitLegalTitle('Politique de confidentialité')).toEqual([
      { text: 'Politique', accent: false },
      { text: ' de', accent: true },
      { text: ' confidentialité', accent: false },
    ]);
    expect(splitLegalTitle('Gérer mes cookies').filter((part) => part.accent).map((part) => part.text.trim())).toEqual(['mes']);
  });

  it('sans mot de liaison, le dernier mot passe en italique ; un seul mot reste en capitales', () => {
    expect(splitLegalTitle('Mentions légales').filter((part) => part.accent).map((part) => part.text.trim())).toEqual(['légales']);
    expect(splitLegalTitle('Crédits')).toEqual([{ text: 'Crédits', accent: false }]);
    expect(splitLegalTitle('')).toEqual([]);
  });

  it('ne change jamais le texte et ne met jamais le premier mot en italique', () => {
    for (const title of ['Politique de confidentialité', 'Gérer mes cookies', 'Mentions légales', 'Crédits', 'La politique du site']) {
      expect(joined(title)).toBe(title);
    }
    expect(splitLegalTitle('La politique du site')[0]?.accent).toBe(false);
  });
});
