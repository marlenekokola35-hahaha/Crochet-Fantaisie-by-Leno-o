import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { siteRulesFrom, type SiteRules } from '@/content/site-rules';
import { RENTAL_SETTINGS_DEFAULTS, RENTAL_SETTING_KEYS, pickRentalSettings } from '@/lib/rental/desk/settings';
import { prisma } from '@/server/db';
import { logWarn } from '@/server/logger';

// Ce que les pages de contenu publiques ont besoin de savoir de la boutique (étape 8) : nom, ville, WhatsApp, réseaux, et les règles de
// location (réglages de l'étape 7). Les numéros de paiement ne sont JAMAIS lus ici (RM-26). Si la base est indisponible (ou pas encore
// amorcée), les pages restent affichables avec les valeurs par défaut du moteur : une page d'information ne doit pas tomber en erreur 500.

export const DEFAULT_STORE_NAME = 'Crochet Fantaisie';
export const DEFAULT_CITY = 'Bouaké';

export interface SiteInfo {
  storeName: string;
  city: string;
  /** Numéro WhatsApp de Leno'o tel qu'enregistré ; null s'il manque. */
  whatsapp: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  rules: SiteRules;
}

const RENTAL_SELECT = Object.fromEntries(RENTAL_SETTING_KEYS.map((key) => [key, true])) as { [K in (typeof RENTAL_SETTING_KEYS)[number]]: true };

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const defaultSiteInfo = (): SiteInfo => ({
  storeName: DEFAULT_STORE_NAME,
  city: DEFAULT_CITY,
  whatsapp: null,
  instagramUrl: null,
  tiktokUrl: null,
  facebookUrl: null,
  contactEmail: null,
  contactPhone: null,
  rules: siteRulesFrom(RENTAL_SETTINGS_DEFAULTS),
});

export async function getSiteInfo(): Promise<SiteInfo> {
  try {
    const row = await prisma.storeSettings.findUnique({
      where: { id: STORE_SETTINGS_ID },
      select: { storeName: true, city: true, sellerWhatsApp: true, instagramUrl: true, tiktokUrl: true, facebookUrl: true, contactEmail: true, contactPhone: true, ...RENTAL_SELECT },
    });
    if (!row) return defaultSiteInfo();
    return {
      storeName: clean(row.storeName) ?? DEFAULT_STORE_NAME,
      city: clean(row.city) ?? DEFAULT_CITY,
      whatsapp: clean(row.sellerWhatsApp),
      instagramUrl: clean(row.instagramUrl),
      tiktokUrl: clean(row.tiktokUrl),
      facebookUrl: clean(row.facebookUrl),
      contactEmail: clean(row.contactEmail),
      contactPhone: clean(row.contactPhone),
      rules: siteRulesFrom(pickRentalSettings(row)),
    };
  } catch (error) {
    logWarn('site-info.unavailable', { message: error instanceof Error ? error.message : String(error) });
    return defaultSiteInfo();
  }
}
