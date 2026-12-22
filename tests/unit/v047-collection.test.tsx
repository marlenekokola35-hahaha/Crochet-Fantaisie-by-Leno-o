import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CARD_INFO_HEIGHT, computeLoopLayout, wrap } from '@/lib/shop/collection-loop';
import { EMPTY_FILTERS, filterDresses } from '@/lib/shop/dress-filter';
import { parseFavorites, toggleFavorite } from '@/lib/shop/favorites';
import type { DressCardData } from '@/server/services/rental-catalog.queries';

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => <a href={href} {...(rest as object)}>{children}</a> }));

const { CollectionLoop } = await import('@/components/landing/CollectionLoop');

const dress = (slug: string, over: Partial<DressCardData> = {}): DressCardData => ({
  id: slug, slug, name: `Robe ${slug}`, reference: null, price24h: 20000, purchasePrice: null, colorHex: null, category: { slug: 'soiree', name: 'Soirée' },
  image: { url: `https://res.cloudinary.com/demo/image/upload/v1/${slug}.jpg`, alt: slug }, availability: { reserved: false, availableAtIso: null }, ...over,
});

describe('recherche et filtres de la collection', () => {
  const list = [dress('ecrue', { name: 'Robe Écrue', price24h: 30000 }), dress('lin', { name: 'Chemise Lin', garment: 'SHIRT', isNew: true, price24h: 15000 }), dress('nuit', { availability: { reserved: true, availableAtIso: null } })];
  const slugs = (over: Partial<typeof EMPTY_FILTERS>) => filterDresses(list, { ...EMPTY_FILTERS, ...over }).map((d) => d.slug);

  it('cherche sans tenir compte des accents, filtre par type, disponibilité et prix, trie', () => {
    expect(slugs({ query: 'ecrue' })).toEqual(['ecrue']);
    expect(slugs({ garment: 'SHIRT' })).toEqual(['lin']);
    expect(slugs({ garment: 'DRESS' })).toEqual(['ecrue', 'nuit']); // sans type renseigné = robe
    expect(slugs({ availableOnly: true })).not.toContain('nuit');
    expect(slugs({ maxPrice: 20000 })).toEqual(['lin', 'nuit']);
    expect(slugs({})).toEqual(['lin', 'ecrue', 'nuit']); // nouveautés d'abord, puis l'ordre d'origine
    expect(slugs({ sort: 'asc' })).toEqual(['lin', 'nuit', 'ecrue']);
  });
});

describe('favoris', () => {
  it('ignore une valeur illisible et ne duplique pas', () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites('{oups')).toEqual([]);
    expect(parseFavorites('["a","a",3,""]')).toEqual(['a']);
  });
  it('ajoute en tête puis retire', () => {
    expect(toggleFavorite(['a'], 'b')).toEqual(['b', 'a']);
    expect(toggleFavorite(['b', 'a'], 'b')).toEqual(['a']);
  });
});

describe('grille en boucle de l’accueil', () => {
  it.each([[1, 390, 660], [6, 390, 660], [6, 1440, 830], [25, 1440, 830]])('%i robes sur %i × %i : période plus grande que l’écran, cartes sans chevauchement', (count, width, height) => {
    const layout = computeLoopLayout(count, width, height);
    expect(layout.cells).toHaveLength(count);
    expect(layout.width).toBeGreaterThanOrEqual(width + layout.tileWidth);
    expect(layout.height).toBeGreaterThanOrEqual(height + layout.tileHeight);
    expect(layout.tileHeight).toBe(Math.round((layout.tileWidth * 5) / 4) + CARD_INFO_HEIGHT);
    layout.cells.forEach((a, i) => layout.cells.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= layout.tileWidth || Math.abs(a.y - b.y) >= layout.tileHeight).toBe(true)));
  });

  it('wrap reste dans l’intervalle, même pour une valeur négative', () => {
    expect(wrap(-10, 0, 100)).toBe(90);
    expect(wrap(230, -50, 150)).toBe(30);
  });

  it('chaque robe n’y figure qu’une fois, avec les collections et les types en bas', () => {
    const html = renderToStaticMarkup(<CollectionLoop collections={[{ id: 'c1', slug: 'soiree', name: 'Soirée', description: null, imageUrl: null, count: 2 }]} dresses={[dress('aya'), dress('bia')]} />);
    expect(html.match(/class="cl-loop__tile"/g)).toHaveLength(2);
    expect(html).toContain('id="collections"');
    expect(html).toContain('href="/collection/soiree"');
    expect(html).toContain('Tous (2)');
    expect(html).toContain('Ensemble (0)');
  });
});
