import { afterEach, describe, expect, it, vi } from 'vitest';
import { absoluteUrl, siteBaseUrl, tryNormalizeSiteUrl } from '@/lib/shop/seo';

// Régression du build Vercel : `NEXT_PUBLIC_SITE_URL=byleno.com` (sans protocole) faisait lever `new URL('byleno.com')`
// dans `generateMetadata` du layout de la boutique, donc échouer le prérendu de toutes les pages publiques.

const { getPublicSettings } = vi.hoisted(() => ({ getPublicSettings: vi.fn() }));
vi.mock('@/server/services/catalog.queries', () => ({ getPublicSettings }));
vi.mock('@/server/services/promotion.service', () => ({ getActivePromotion: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn(), usePathname: () => '/', useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));

afterEach(() => vi.unstubAllEnvs());

describe('tryNormalizeSiteUrl', () => {
  it('domaine nu : ajoute https://', () => {
    expect(tryNormalizeSiteUrl('byleno.com')).toBe('https://byleno.com');
    expect(tryNormalizeSiteUrl('by-leno-o.vercel.app')).toBe('https://by-leno-o.vercel.app');
  });

  it('espaces, « / » finaux et chemin : renvoie l’origine seule', () => {
    expect(tryNormalizeSiteUrl('  by-leno-o.vercel.app  ')).toBe('https://by-leno-o.vercel.app');
    expect(tryNormalizeSiteUrl('https://by-leno-o.vercel.app/')).toBe('https://by-leno-o.vercel.app');
    expect(tryNormalizeSiteUrl('https://exemple.test///')).toBe('https://exemple.test');
  });

  it('http explicite conservé (tests locaux)', () => {
    expect(tryNormalizeSiteUrl('http://localhost:3000')).toBe('http://localhost:3000');
  });

  it('absente, vide ou inutilisable : null, sans jamais lever', () => {
    expect(tryNormalizeSiteUrl(undefined)).toBeNull();
    expect(tryNormalizeSiteUrl(null)).toBeNull();
    expect(tryNormalizeSiteUrl('')).toBeNull();
    expect(tryNormalizeSiteUrl('   ')).toBeNull();
    expect(tryNormalizeSiteUrl('http://')).toBeNull();
    expect(tryNormalizeSiteUrl('ftp://exemple.test')).toBeNull();
    expect(tryNormalizeSiteUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('adresse du site saisie sans protocole', () => {
  it('siteBaseUrl : domaine nu accepté ; valeur inutilisable traitée comme non configurée', () => {
    expect(siteBaseUrl('byleno.com', 'production')).toBe('https://byleno.com');
    expect(siteBaseUrl('ftp://exemple.test', 'production')).toBeNull();
    expect(siteBaseUrl('ftp://exemple.test', 'development')).toBe('http://localhost:3000');
  });

  it('absoluteUrl : adresse absolue complète, ou null si non configurée', () => {
    expect(absoluteUrl('/faq', 'byleno.com')).toBe('https://byleno.com/faq');
    expect(absoluteUrl('/', 'by-leno-o.vercel.app')).toBe('https://by-leno-o.vercel.app/');
    expect(absoluteUrl('/faq', undefined)).toBeNull();
    expect(absoluteUrl('/faq', '')).toBeNull();
  });
});

describe('layout de la boutique : generateMetadata', () => {
  async function metadataWith(siteUrl: string | undefined) {
    vi.resetModules();
    if (siteUrl === undefined) vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    else vi.stubEnv('NEXT_PUBLIC_SITE_URL', siteUrl);
    getPublicSettings.mockResolvedValue({ storeName: 'Crochet Fantaisie by Leno’o' });
    const { generateMetadata } = await import('@/app/(boutique)/layout');
    return generateMetadata();
  }

  it('domaine sans protocole (cas du build Vercel) : ne lève pas, metadataBase en https', async () => {
    const metadata = await metadataWith('byleno.com');
    expect(metadata.metadataBase?.href).toBe('https://byleno.com/');
  });

  it('adresse complète : metadataBase inchangée', async () => {
    const metadata = await metadataWith('https://by-leno-o.vercel.app');
    expect(metadata.metadataBase?.href).toBe('https://by-leno-o.vercel.app/');
  });

  it('adresse absente ou inutilisable : pas de metadataBase, mais aucune erreur', async () => {
    expect(await metadataWith(undefined)).not.toHaveProperty('metadataBase');
    expect(await metadataWith('ftp://exemple.test')).not.toHaveProperty('metadataBase');
  });
});
