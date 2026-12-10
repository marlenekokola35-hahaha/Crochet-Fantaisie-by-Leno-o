import { describe, expect, it } from 'vitest';
import { buildDressPayload, emptyVariant, measurementsToText, textToMeasurements, toDressFormValues, type DressFormInitial } from '@/lib/admin/dress-form';
import { dressInputSchema } from '@/lib/validation/dress.schema';

const initial: DressFormInitial = {
  id: 'prod_1',
  name: 'Robe Aurore',
  slug: 'robe-aurore',
  reference: 'R001',
  description: 'Une robe longue.',
  occasions: ['Mariage', 'Gala'],
  careInstructions: null,
  price24h: 25000,
  pricePerExtraDay: 15000,
  pricePhotoShoot: null,
  pricePhotoHalfDay: null,
  pricePhotoExtraHour: null,
  depositAmount: 40000,
  replacementValue: 120000,
  status: 'PUBLISHED',
  sortOrder: 2,
  seoTitle: null,
  metaDescription: null,
  images: [{ url: 'https://res.cloudinary.com/demo/image/upload/a.jpg', publicId: 'boutique/a', alt: 'Robe Aurore' }],
  variants: [{ id: 'var_1', size: '38', label: '38', measurements: { poitrine: 92, taille: 70 }, isAdjustable: true, condition: null, bufferHours: 24, notes: null, isActive: true, isUsed: true }],
};

describe('mesures d’un exemplaire', () => {
  it('une mesure par ligne, avec ou sans deux-points', () => {
    expect(textToMeasurements('poitrine: 92\ntaille 70\nhanches: 98,5\nlongueur: 140 cm')).toEqual({ poitrine: 92, taille: 70, hanches: 98.5, longueur: '140 cm' });
  });

  it('ignore les lignes vides, sans nom ou sans valeur ; rien d’exploitable → null', () => {
    expect(textToMeasurements('\n  \n: 92\npoitrine:\nseul')).toBeNull();
  });

  it('aller-retour sans perte', () => {
    expect(textToMeasurements(measurementsToText({ poitrine: 92, taille: 70 }))).toEqual({ poitrine: 92, taille: 70 });
    expect(measurementsToText(null)).toBe('');
    expect(measurementsToText([1, 2])).toBe('');
  });
});

describe('formulaire robe ↔ charge utile', () => {
  it('une robe existante revient telle quelle du formulaire au serveur', () => {
    const { payload, errors } = buildDressPayload(toDressFormValues(initial));
    expect(errors).toEqual({});
    const parsed = dressInputSchema.parse(payload);
    expect(parsed).toMatchObject({ name: 'Robe Aurore', slug: 'robe-aurore', reference: 'R001', price24h: 25000, pricePerExtraDay: 15000, depositAmount: 40000, status: 'PUBLISHED', occasions: ['Mariage', 'Gala'] });
    // L'identifiant de l'exemplaire est conservé : on met à jour LA pièce, on ne la recrée pas.
    expect(parsed.variants[0]).toMatchObject({ id: 'var_1', size: '38', isAdjustable: true, measurements: { poitrine: 92, taille: 70 } });
  });

  it('un montant vide devient null, un montant illisible est refusé avant l’envoi', () => {
    const values = { ...toDressFormValues(initial), pricePerExtraDay: '', depositAmount: 'beaucoup' };
    const { payload, errors } = buildDressPayload(values);
    expect(payload.pricePerExtraDay).toBeNull();
    expect(errors['depositAmount']).toBeDefined();
  });

  it('accepte les montants saisis avec des espaces ou « FCFA »', () => {
    const { payload } = buildDressPayload({ ...toDressFormValues(initial), price24h: '25 000 FCFA' });
    expect(payload.price24h).toBe(25000);
  });

  it('un nouvel exemplaire n’a pas d’identifiant et reçoit 24 h de battement', () => {
    const { payload } = buildDressPayload({ ...toDressFormValues(), name: 'Robe', description: 'Texte', variants: [{ ...emptyVariant(), size: '40' }] });
    const variant = payload.variants?.[0];
    expect(variant).toMatchObject({ size: '40', bufferHours: 24, isActive: true });
    expect(variant).not.toHaveProperty('id');
  });

  it('un battement illisible est signalé sur la bonne ligne', () => {
    const { errors } = buildDressPayload({ ...toDressFormValues(initial), variants: [{ ...emptyVariant(), size: '40', bufferHours: 'une journée' }] });
    expect(errors['variants.0.bufferHours']).toBeDefined();
  });

  it('un lien vide n’est pas envoyé (le serveur le déduit du nom)', () => {
    const { payload } = buildDressPayload({ ...toDressFormValues(), slug: '  ', name: 'Robe', description: 'Texte' });
    expect(payload).not.toHaveProperty('slug');
  });

  it('deux exemplaires neufs ont des clés distinctes', () => {
    expect(emptyVariant().key).not.toBe(emptyVariant().key);
  });
});
