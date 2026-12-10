import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
const logWarn = vi.hoisted(() => vi.fn());
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn, logError: vi.fn() }));

const { DEFAULT_CITY, DEFAULT_STORE_NAME, defaultSiteInfo, getSiteInfo } = await import('@/server/services/site-info.service');

const row = (patch: Record<string, unknown> = {}) => ({
  storeName: 'Crochet Fantaisie by Leno’o',
  city: 'Bouaké',
  sellerWhatsApp: '+2250153505327',
  instagramUrl: 'https://instagram.com/leno',
  tiktokUrl: null,
  facebookUrl: '  ',
  contactEmail: ' contact@exemple.test ',
  contactPhone: null,
  ...RENTAL_SETTINGS_DEFAULTS,
  ...patch,
});

beforeEach(() => vi.clearAllMocks());

describe('informations publiques du site', () => {
  it('lit les coordonnées et les règles ; les champs vides ou blancs deviennent null', async () => {
    const findUnique = vi.fn(async () => row({ downPaymentPercent: 30, holdHours: 72 }));
    holder.prisma = { storeSettings: { findUnique } };
    const info = await getSiteInfo();
    expect(info).toMatchObject({ storeName: 'Crochet Fantaisie by Leno’o', city: 'Bouaké', whatsapp: '+2250153505327', instagramUrl: 'https://instagram.com/leno', tiktokUrl: null, facebookUrl: null, contactEmail: 'contact@exemple.test', contactPhone: null });
    expect(info.rules).toMatchObject({ downPaymentPercent: 30, holdHours: 72, cancelRefundPercent: 25, latePenaltyPercent: 10, depositRefundHours: 24, creationAdvancePercent: 50 });
  });

  it('ne demande jamais les numéros de paiement, le numéro Wave, l’adresse ni l’identité légale (RM-26, §17.9)', async () => {
    const findUnique = vi.fn(async () => row());
    holder.prisma = { storeSettings: { findUnique } };
    await getSiteInfo();
    const select = (findUnique.mock.calls[0]?.[0] as { select: Record<string, boolean> }).select;
    for (const forbidden of ['paymentNumbers', 'waveNumber', 'address', 'legalName', 'notificationEmail', 'paymentRules']) expect(select[forbidden]).toBeUndefined();
    expect(select.sellerWhatsApp).toBe(true);
  });

  it('sans ligne de réglages, la page reste affichable avec les valeurs par défaut', async () => {
    holder.prisma = { storeSettings: { findUnique: vi.fn(async () => null) } };
    const info = await getSiteInfo();
    expect(info).toEqual(defaultSiteInfo());
    expect(info.storeName).toBe(DEFAULT_STORE_NAME);
    expect(info.city).toBe(DEFAULT_CITY);
    expect(info.whatsapp).toBeNull();
  });

  it('base indisponible : valeurs par défaut et un avertissement au journal, pas d’erreur 500', async () => {
    holder.prisma = { storeSettings: { findUnique: vi.fn(async () => { throw new Error('connexion refusée'); }) } };
    const info = await getSiteInfo();
    expect(info).toEqual(defaultSiteInfo());
    expect(logWarn).toHaveBeenCalledWith('site-info.unavailable', { message: 'connexion refusée' });
  });
});
