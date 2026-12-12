import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';
import { CONTENT_PAGES } from '@/lib/seo/content-pages';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
// Le carrousel WebGL de la page Photographes est un composant serveur asynchrone (il lit le catalogue) : le rendu simple de ce test ne sait pas l'attendre.
vi.mock('@/components/shop/DressShowcase', () => ({ DressShowcase: () => null }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));

// Les six pages du groupe de routes (boutique), appelées comme le fait Next : métadonnées, puis composant serveur asynchrone.
const loaders = {
  '/comment-ca-marche': () => import('@/app/(boutique)/comment-ca-marche/page'),
  '/faq': () => import('@/app/(boutique)/faq/page'),
  '/conditions-de-location': () => import('@/app/(boutique)/conditions-de-location/page'),
  '/photographes': () => import('@/app/(boutique)/photographes/page'),
  '/sur-mesure': () => import('@/app/(boutique)/sur-mesure/page'),
  '/contact': () => import('@/app/(boutique)/contact/page'),
} as const;

const row = (patch: Record<string, unknown> = {}) => ({
  storeName: 'Crochet Fantaisie by Leno’o',
  city: 'Bouaké',
  sellerWhatsApp: '+2250153505327',
  instagramUrl: 'https://instagram.com/leno',
  tiktokUrl: 'https://tiktok.com/@leno',
  facebookUrl: null,
  contactEmail: null,
  contactPhone: null,
  ...RENTAL_SETTINGS_DEFAULTS,
  ...patch,
});
const useDb = (value: unknown) => {
  holder.prisma = { storeSettings: { findUnique: vi.fn(async () => value) } };
};
const render = async (path: keyof typeof loaders): Promise<string> => {
  const page = await loaders[path]();
  return renderToStaticMarkup(await (page.default as () => Promise<ReactElement>)());
};
const jsonLd = (html: string): Array<Record<string, unknown>> =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((match) => JSON.parse(match[1] as string) as Record<string, unknown>);

beforeEach(() => useDb(row()));

describe('pages de contenu : une route par page de la liste', () => {
  it('chaque page déclare les métadonnées de sa fiche dans la liste (titre, description, adresse canonique)', async () => {
    for (const entry of CONTENT_PAGES) {
      const page = await loaders[entry.path]();
      expect(page.metadata.title).toEqual({ absolute: entry.title });
      expect(page.metadata.description).toBe(entry.description);
      expect(page.metadata.alternates?.canonical).toBe(entry.path);
    }
  });

  it('chaque page s’affiche avec un seul h1 et un fil d’Ariane en données structurées', async () => {
    for (const entry of CONTENT_PAGES) {
      const html = await render(entry.path);
      expect(html.split('<h1').length - 1).toBe(1);
      const breadcrumb = jsonLd(html).find((data) => data['@type'] === 'BreadcrumbList') as { itemListElement: Array<{ item: string }> };
      expect(breadcrumb.itemListElement.at(-1)?.item.endsWith(entry.path)).toBe(true);
    }
  });
});

describe('pages de contenu : données de la boutique', () => {
  it('la FAQ publie treize questions en données structurées, avec les règles en vigueur', async () => {
    useDb(row({ downPaymentPercent: 30 }));
    const html = await render('/faq');
    const faq = jsonLd(html).find((data) => data['@type'] === 'FAQPage') as { mainEntity: Array<{ acceptedAnswer: { text: string } }> };
    expect(faq.mainEntity).toHaveLength(13);
    expect(faq.mainEntity.map((entry) => entry.acceptedAnswer.text.replace(/[\u00a0\u202f]/g, ' ')).join(' ')).toContain('30 % du prix de location');
  });

  it('le contact déclare l’activité en zone desservie à Bouaké, avec les réseaux renseignés seulement', async () => {
    const html = await render('/contact');
    const business = jsonLd(html).find((data) => data['@type'] === 'ClothingStore') as Record<string, unknown>;
    expect(business.areaServed).toEqual({ '@type': 'City', name: 'Bouaké' });
    expect(business.sameAs).toEqual(['https://instagram.com/leno', 'https://tiktok.com/@leno']);
    expect(business.address).toBeUndefined();
    expect(html).toContain('href="https://instagram.com/leno"');
    expect(html).not.toContain('Facebook');
  });

  it('les boutons WhatsApp pointent vers le numéro de Leno’o', async () => {
    for (const path of ['/photographes', '/sur-mesure', '/contact', '/faq'] as const) expect(await render(path)).toContain('2250153505327');
  });

  it('base vide ou indisponible : les pages s’affichent quand même, sans bouton WhatsApp ni lien cassé', async () => {
    useDb(null);
    for (const entry of CONTENT_PAGES) {
      const html = await render(entry.path);
      expect(html).toContain('<h1');
      expect(html).not.toContain('wa.me');
      expect(html).not.toMatch(/href="(null|undefined)"/);
    }
    holder.prisma = { storeSettings: { findUnique: vi.fn(async () => { throw new Error('connexion refusée'); }) } };
    expect(await render('/faq')).toContain('Comment réserver une robe');
  });

  it('une règle changée dans les réglages change la page sans toucher au texte', async () => {
    useDb(row({ holdHours: 72, depositRefundHours: 36 }));
    const html = (await render('/comment-ca-marche')).replace(/[\u00a0\u202f]/g, ' ');
    expect(html).toContain('pendant 72 h');
    expect(html).toContain('au plus tard 36 h');
  });
});
