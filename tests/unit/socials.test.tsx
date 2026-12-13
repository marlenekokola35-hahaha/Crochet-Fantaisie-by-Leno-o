import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMenuContacts, buildSocialLinks } from '@/lib/shop/socials';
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

  it('pied de page : un lien par réseau, filigrane, « Crédits » après « Cookies » avec le logo AKATech, plus de « Créé »', () => {
    const html = renderToStaticMarkup(<Footer settings={all} reservationEnabled />);
    for (const label of ['+225 07 00 00 00 00', 'Instagram', 'TikTok', 'Facebook']) expect(html).toContain(`>${label}</a>`);
    expect(html).toContain('class="fz-mark"');
    expect(html.indexOf('href="/cookies"')).toBeLessThan(html.indexOf('href="/credits"'));
    expect(html).toContain('/brand/akatech-logo.webp');
    expect(html).not.toContain('>Créé<');
    expect(html).toContain('footer-logo');
  });

  it('13 déc. 2026 : pied de page « © 2026 by Leno’o. Tous droits réservés. » (et non plus le nom de la boutique)', () => {
    const html = renderToStaticMarkup(<Footer settings={all} reservationEnabled />);
    expect(html).toContain(`© ${new Date().getFullYear()} by Leno’o. Tous droits réservés.`);
    expect(html).not.toContain('Crochet Fantaisie. Tous droits');
  });

  it('menu du téléphone : seulement WhatsApp et e-mail ; à défaut de numéro dans les Réglages, celui de la marque ; l’e-mail seulement s’il est renseigné', () => {
    expect(buildMenuContacts({ ...all, contactEmail: 'contact@exemple.test' })).toEqual([
      { name: 'whatsapp', label: '+225 07 00 00 00 00', href: 'https://wa.me/2250700000000' },
      { name: 'mail', label: 'contact@exemple.test', href: 'mailto:contact@exemple.test' },
    ]);
    expect(buildMenuContacts(base)).toEqual([{ name: 'whatsapp', label: '+225 07 09 06 25 50', href: 'https://wa.me/2250709062550' }]);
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
