import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSocialLinks } from '@/lib/shop/socials';
import { Footer } from '@/components/shop/Footer';
import type { PublicSettings } from '@/server/services/catalog.queries';

vi.mock('@/components/shop/SmashGame', () => ({ SmashGame: () => null }));
vi.mock('@/components/shop/FooterCredit', () => ({ FooterCredit: () => null }));

const base: PublicSettings = {
  storeName: 'Crochet Fantaisie', whatsappNumber: null, whatsappLink: null, contactEmail: null, contactPhone: null,
  instagramUrl: null, tiktokUrl: null, facebookUrl: null, focusProductId: null, depositAmount: 2000,
};
const all: PublicSettings = {
  ...base, whatsappLink: 'https://wa.me/2250700000000', instagramUrl: 'https://instagram.com/awa', tiktokUrl: 'https://tiktok.com/@awa', facebookUrl: 'https://facebook.com/awa',
};

describe('réseaux de la marque', () => {
  it('ordre : WhatsApp, Instagram, TikTok, Facebook ; un réseau sans lien n’apparaît pas', () => {
    expect(buildSocialLinks(all).map((link) => link.name)).toEqual(['whatsapp', 'instagram', 'tiktok', 'facebook']);
    expect(buildSocialLinks({ ...all, tiktokUrl: null, whatsappLink: null }).map((link) => link.name)).toEqual(['instagram', 'facebook']);
    expect(buildSocialLinks(base)).toEqual([]);
  });

  it('pied de page : les quatre réseaux sont écrits en lettres, un lien par réseau, sous le logo et le slogan (plus d’icônes)', () => {
    const html = renderToStaticMarkup(<Footer settings={all} reservationEnabled />);
    const brand = html.slice(html.indexOf('class="ft-brand"'), html.indexOf('footer-info-title'));
    expect(brand).toContain('class="ft-socials"');
    for (const label of ['WhatsApp', 'Instagram', 'TikTok', 'Facebook']) expect(brand).toContain(`>${label}</a>`);
    expect(brand).not.toContain('<svg');
    expect(brand.indexOf('<img')).toBeLessThan(brand.indexOf('ft-slogan'));
    expect(brand.indexOf('ft-slogan')).toBeLessThan(brand.indexOf('ft-socials'));
    // Un <li> par réseau : ils ne peuvent plus se coller les uns aux autres (« WHATSAPPINSTAGRAM… »).
    expect(brand.match(/<li>/g)?.length).toBe(4);
  });

  it('pied de page : filigrane « By Leno’o », pages légales en bas, « Crédits » vers /credits, lien « Créé » vers AKATech', () => {
    const html = renderToStaticMarkup(<Footer settings={all} reservationEnabled />);
    expect(html).toContain('class="ft-watermark" aria-hidden="true">By Leno’o</p>');
    expect(html).not.toContain('CROCHET FANTAISIE');
    const legal = html.slice(html.indexOf('class="ft-legal"'));
    for (const href of ['/mentions-legales', '/politique-de-confidentialite', '/cookies', '/credits']) expect(legal).toContain(`href="${href}"`);
    expect(legal).toContain('>Crédits</a>');
    expect(legal).not.toContain('Créé par');
    expect(html).toContain('footer-logo'); // emplacement où se pose le logo de l’en-tête (FooterLogoDock)
    expect(html.indexOf('footer-info-title')).toBeLessThan(html.indexOf('footer-nav-title'));
  });

  it('filigrane du pied de page : écrit dans la police du logo (variable --font-logo)', async () => {
    const { readFileSync } = await import('node:fs');
    const path = await import('node:path');
    const ui = readFileSync(path.resolve(__dirname, '../../src/styles/ui.css'), 'utf-8');
    const rule = ui.split('\n').find((line) => line.startsWith('.footer-watermark')) ?? '';
    expect(rule).toContain('font-family: var(--font-logo)');
    const tokens = readFileSync(path.resolve(__dirname, '../../src/styles/tokens.css'), 'utf-8');
    expect(tokens).toMatch(/--font-logo: 'Modak'/);
  });
});

describe('repli des liens par l’environnement', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function settingsWithEnv(env: Record<string, string>, dbRow: Record<string, unknown> | null) {
    vi.resetModules();
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    vi.stubEnv('SKIP_DB_AT_BUILD', '');
    vi.doMock('@/server/db', () => ({ prisma: { storeSettings: { findUnique: vi.fn().mockResolvedValue(dbRow) } } }));
    const queries = await import('@/server/services/catalog.queries');
    return queries.getPublicSettings();
  }

  it('INSTAGRAM_URL, TIKTOK_URL et FACEBOOK_URL comblent les liens vides des réglages', async () => {
    const settings = await settingsWithEnv(
      { INSTAGRAM_URL: 'https://instagram.com/crochetfantaisie', TIKTOK_URL: 'https://tiktok.com/@crochetfantaisie', FACEBOOK_URL: 'https://facebook.com/crochetfantaisie' },
      { storeName: 'X', sellerWhatsApp: '+2250700000000', contactEmail: null, contactPhone: null, instagramUrl: null, tiktokUrl: null, facebookUrl: null, focusProductId: null, depositAmount: 2000 },
    );
    expect(settings.instagramUrl).toBe('https://instagram.com/crochetfantaisie');
    expect(settings.tiktokUrl).toBe('https://tiktok.com/@crochetfantaisie');
    expect(settings.facebookUrl).toBe('https://facebook.com/crochetfantaisie');
  });

  it('un lien saisi dans les réglages l’emporte ; une valeur invalide ou en http est ignorée', async () => {
    const settings = await settingsWithEnv(
      { INSTAGRAM_URL: 'https://instagram.com/env', TIKTOK_URL: 'http://tiktok.com/@insecure', FACEBOOK_URL: 'pas une adresse' },
      { storeName: 'X', sellerWhatsApp: 'À configurer', contactEmail: null, contactPhone: null, instagramUrl: 'https://instagram.com/db', tiktokUrl: null, facebookUrl: null, focusProductId: null, depositAmount: 2000 },
    );
    expect(settings.instagramUrl).toBe('https://instagram.com/db');
    expect(settings.tiktokUrl).toBeNull();
    expect(settings.facebookUrl).toBeNull();
  });
});
