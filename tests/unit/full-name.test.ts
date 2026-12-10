import { describe, expect, it } from 'vitest';

import { FULL_NAME_MESSAGE, isFullName, normalizeFullName } from '@/lib/validation/full-name';

describe('normalizeFullName', () => {
  it('retire les espaces en trop, insécables compris', () => {
    expect(normalizeFullName('  Awa \u00A0  Koné\u202F ')).toBe('Awa Koné');
  });
});

describe('isFullName', () => {
  it('accepte un nom et un prénom', () => {
    expect(isFullName('Awa Koné')).toBe(true);
    expect(isFullName('Kouassi Ama')).toBe(true);
  });

  it('accepte les tirets, apostrophes et accents', () => {
    expect(isFullName('Jean-Pierre Kouamé')).toBe(true);
    expect(isFullName("N'Guessan Awa")).toBe(true);
    expect(isFullName('N’Dri Marie Josée')).toBe(true);
    expect(isFullName('Élodie Yéo')).toBe(true);
  });

  it('accepte des espaces en trop autour et entre les mots', () => {
    expect(isFullName('  Awa    Koné  ')).toBe(true);
  });

  it('refuse un seul mot', () => {
    expect(isFullName('Awa')).toBe(false);
    expect(isFullName('  Koné  ')).toBe(false);
  });

  it('refuse les initiales seules', () => {
    expect(isFullName('A B')).toBe(false);
    expect(isFullName('A. Koné')).toBe(false);
  });

  it('refuse les chiffres et les symboles', () => {
    expect(isFullName('Awa 123')).toBe(false);
    expect(isFullName('Awa @Koné')).toBe(false);
    expect(isFullName('Awa Koné2')).toBe(false);
  });

  it('refuse le vide et les noms démesurés', () => {
    expect(isFullName('')).toBe(false);
    expect(isFullName('   ')).toBe(false);
    expect(isFullName(`${'Aa'.repeat(40)} ${'Bb'.repeat(40)}`)).toBe(false);
  });

  it('a un message en français', () => {
    expect(FULL_NAME_MESSAGE).toContain('nom');
    expect(FULL_NAME_MESSAGE).toContain('prénom');
  });
});
