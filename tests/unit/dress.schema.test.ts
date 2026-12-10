import { describe, expect, it } from 'vitest';
import { dressInputSchema } from '@/lib/validation/dress.schema';

const image = { url: 'https://res.cloudinary.com/demo/image/upload/a.jpg', publicId: 'boutique/a', alt: 'Robe bordeaux de face' };
const variant = (overrides: Record<string, unknown> = {}) => ({ size: '38', ...overrides });
const draft = (overrides: Record<string, unknown> = {}) => ({
  name: 'Robe Aurore',
  description: 'Une robe longue en crochet.',
  status: 'DRAFT',
  images: [],
  variants: [],
  ...overrides,
});
const published = (overrides: Record<string, unknown> = {}) =>
  draft({ status: 'PUBLISHED', images: [image], price24h: 25000, depositAmount: 40000, variants: [variant()], ...overrides });

const errorsOf = (input: unknown): Record<string, string[] | undefined> => {
  const result = dressInputSchema.safeParse(input);
  if (result.success) throw new Error('Une erreur de validation était attendue.');
  return result.error.flatten().fieldErrors;
};

describe('saisie d’une robe : brouillon', () => {
  it('un brouillon minimal est accepté, sans tarif ni exemplaire', () => {
    const parsed = dressInputSchema.parse(draft());
    expect(parsed.price24h).toBeNull();
    expect(parsed.depositAmount).toBeNull();
    expect(parsed.reference).toBeNull();
    expect(parsed.occasions).toEqual([]);
    expect(parsed.variants).toEqual([]);
  });

  it('un montant vide reste « à confirmer » (null), jamais 0 (RM-03)', () => {
    const parsed = dressInputSchema.parse(draft({ price24h: null, pricePerExtraDay: undefined }));
    expect(parsed.price24h).toBeNull();
    expect(parsed.pricePerExtraDay).toBeNull();
  });

  it('une caution de 0 est une vraie valeur', () => {
    expect(dressInputSchema.parse(draft({ depositAmount: 0 })).depositAmount).toBe(0);
  });

  it('refuse un montant décimal, négatif ou démesuré', () => {
    expect(errorsOf(draft({ price24h: 25000.5 }))['price24h']).toBeDefined();
    expect(errorsOf(draft({ price24h: -1 }))['price24h']).toBeDefined();
    expect(errorsOf(draft({ depositAmount: 99_000_000 }))['depositAmount']).toBeDefined();
  });

  it('la référence est mise en majuscules ; vide devient absente ; mal formée refusée', () => {
    expect(dressInputSchema.parse(draft({ reference: ' r001 ' })).reference).toBe('R001');
    expect(dressInputSchema.parse(draft({ reference: '' })).reference).toBeNull();
    expect(errorsOf(draft({ reference: 'R 001' }))['reference']).toBeDefined();
    expect(errorsOf(draft({ reference: 'R'.repeat(21) }))['reference']).toBeDefined();
  });
});

describe('saisie d’une robe : publication', () => {
  it('une robe complète peut être publiée', () => {
    expect(dressInputSchema.safeParse(published()).success).toBe(true);
  });

  it('exige photo, prix pour 24 h, caution et un exemplaire proposé', () => {
    const errors = errorsOf(published({ images: [], price24h: null, depositAmount: null, variants: [] }));
    for (const field of ['images', 'price24h', 'depositAmount', 'variants']) expect(errors[field]).toBeDefined();
  });

  it('un exemplaire désactivé ne suffit pas pour publier', () => {
    expect(errorsOf(published({ variants: [variant({ isActive: false })] }))['variants']).toBeDefined();
  });

  it('une caution de 0 permet de publier', () => {
    expect(dressInputSchema.safeParse(published({ depositAmount: 0 })).success).toBe(true);
  });
});

describe('saisie d’une robe : exemplaires', () => {
  it('valeurs par défaut : battement de 24 h, proposé, non retouchable', () => {
    const parsed = dressInputSchema.parse(draft({ variants: [variant()] }));
    expect(parsed.variants[0]).toMatchObject({ size: '38', bufferHours: 24, isActive: true, isAdjustable: false, measurements: null, condition: null, notes: null });
  });

  it('chaque taille est unique (sans tenir compte de la casse)', () => {
    expect(errorsOf(draft({ variants: [variant({ size: 'm' }), variant({ size: 'M' })] }))['variants']).toBeDefined();
  });

  it('la même pièce ne peut pas figurer deux fois', () => {
    expect(errorsOf(draft({ variants: [variant({ id: 'v1' }), variant({ id: 'v1', size: '40' })] }))['variants']).toBeDefined();
  });

  it('les mesures sont enregistrées ; un objet vide devient absent', () => {
    expect(dressInputSchema.parse(draft({ variants: [variant({ measurements: { poitrine: 92, taille: '70 cm' } })] })).variants[0]?.measurements).toEqual({ poitrine: 92, taille: '70 cm' });
    expect(dressInputSchema.parse(draft({ variants: [variant({ measurements: {} })] })).variants[0]?.measurements).toBeNull();
  });

  it('refuse un battement négatif, décimal ou démesuré', () => {
    for (const bufferHours of [-1, 1.5, 241]) expect(dressInputSchema.safeParse(draft({ variants: [variant({ bufferHours })] })).success).toBe(false);
  });

  it('refuse la même photo deux fois', () => {
    expect(errorsOf(draft({ images: [image, image] }))['images']).toBeDefined();
  });
});
