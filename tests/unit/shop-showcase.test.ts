import { describe, expect, it } from 'vitest';
import { SHOWCASE_MIN_WEBGL, showcaseTextureUrl, toShowcaseItems } from '@/lib/shop/showcase';
import type { DressCardData } from '@/server/services/rental-catalog.queries';

const dress = (over: Partial<DressCardData> & { slug: string }): DressCardData => ({
  id: over.slug,
  name: over.name ?? `Robe ${over.slug}`,
  reference: null,
  price24h: 25000,
  purchasePrice: null,
  colorHex: null,
  category: null,
  availability: { reserved: false, availableAtIso: null },
  image: { url: `https://res.cloudinary.com/demo/image/upload/v1/${over.slug}.jpg`, alt: `Photo ${over.slug}` },
  ...over,
});

describe('carrousel WebGL : robes → vignettes', () => {
  it('chaque vignette mène à la fiche de SA robe (/robe/<slug>)', () => {
    const items = toShowcaseItems([dress({ slug: 'aya' }), dress({ slug: 'fanta' })]);
    expect(items.map((item) => item.href)).toEqual(['/robe/aya', '/robe/fanta']);
    expect(items[0]).toMatchObject({ title: 'Robe aya', alt: 'Photo aya' });
  });

  it('écarte une robe sans photo : rien à montrer', () => {
    const items = toShowcaseItems([dress({ slug: 'aya' }), dress({ slug: 'sans-photo', image: null })]);
    expect(items.map((item) => item.href)).toEqual(['/robe/aya']);
  });

  it('n’écrit un prix que s’il est renseigné', () => {
    const [withPrice, withoutPrice] = toShowcaseItems([dress({ slug: 'a', price24h: 25000 }), dress({ slug: 'b', price24h: null })]);
    expect(withPrice?.subtitle).toMatch(/^dès .*24 h$/);
    expect(withoutPrice).not.toHaveProperty('subtitle');
  });

  it('demande à Cloudinary une image 4:5 de 720 px au format automatique, et respecte la limite', () => {
    expect(showcaseTextureUrl('https://res.cloudinary.com/demo/image/upload/v1/a.jpg')).toBe('https://res.cloudinary.com/demo/image/upload/c_fill,ar_4:5,w_720,f_auto,q_auto/v1/a.jpg');
    expect(toShowcaseItems(Array.from({ length: 30 }, (_, i) => dress({ slug: `r${i}` })), 5)).toHaveLength(5);
  });

  it('le défilement courbe demande au moins 3 robes', () => {
    expect(SHOWCASE_MIN_WEBGL).toBe(3);
  });
});
