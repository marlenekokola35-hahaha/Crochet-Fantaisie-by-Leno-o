import r1 from '@/components/landing/demo/robe-1.webp';
import r1h from '@/components/landing/demo/robe-1-haut.webp';
import r1b from '@/components/landing/demo/robe-1-bas.webp';
import r2 from '@/components/landing/demo/robe-2.webp';
import r2h from '@/components/landing/demo/robe-2-haut.webp';
import r2b from '@/components/landing/demo/robe-2-bas.webp';
import r3 from '@/components/landing/demo/robe-3.webp';
import r3h from '@/components/landing/demo/robe-3-haut.webp';
import r3b from '@/components/landing/demo/robe-3-bas.webp';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';

// Illustrations affichées tant qu'aucune robe n'est publiée. Jamais écrites en base.
const photos = (name: string, ...list: Array<{ src: string }>) => list.map((image, i) => ({ url: image.src, alt: `${name} (illustration, vue ${i + 1})` }));

export const DEMO_DRESSES = [
  { slug: 'illustration-1', name: 'Robe bleue à franges', garment: 'DRESS' as const, images: photos('Robe bleue à franges', r1, r1h, r1b) },
  { slug: 'illustration-2', name: 'Ensemble blanc à perles', garment: 'SET' as const, images: photos('Ensemble blanc à perles', r2, r2h, r2b) },
  { slug: 'illustration-3', name: 'Robe blanche coquillage', garment: 'DRESS' as const, images: photos('Robe blanche coquillage', r3, r3h, r3b) },
];

export const findDemoDress = (slug: string) => DEMO_DRESSES.find((dress) => dress.slug === slug);

/** Six cartes par collection (ou six en tout) : assez pour remplir la grille. */
export function demoCards(collections: readonly Pick<CollectionCardData, 'slug' | 'name'>[]): DressCardData[] {
  const groups = collections.length > 0 ? collections.map(({ slug, name }) => ({ slug, name })) : [null];
  return groups.flatMap((category, c) =>
    Array.from({ length: 6 }, (_, i) => {
      const dress = DEMO_DRESSES[i % DEMO_DRESSES.length]!;
      return { ...dress, id: `demo-${c}-${i}`, category, image: dress.images[0]!, reference: null, price24h: null, purchasePrice: null, colorHex: null, availability: { reserved: false, availableAtIso: null } };
    }),
  );
}
