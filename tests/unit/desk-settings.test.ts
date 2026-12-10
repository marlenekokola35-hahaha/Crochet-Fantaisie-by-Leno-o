import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';
import {
  DEFAULT_DEPOSIT_REFUND_HOURS,
  RENTAL_SETTINGS_DEFAULTS,
  RENTAL_SETTING_FIELDS,
  RENTAL_SETTING_GROUPS,
  RENTAL_SETTING_KEYS,
  describeHours,
  diffRentalSettings,
  lateFeeExample,
  pickRentalSettings,
} from '@/lib/rental/desk/settings';
import { rentalSettingsSchema } from '@/lib/validation/rental-settings.schema';

describe('réglages de la location : métadonnées', () => {
  it('chaque réglage a exactement un champ, rangé dans un groupe existant, avec des bornes cohérentes', () => {
    expect(RENTAL_SETTING_FIELDS.map((field) => field.key).sort()).toEqual([...RENTAL_SETTING_KEYS].sort());
    const groups = RENTAL_SETTING_GROUPS.map((group) => group.id);
    for (const field of RENTAL_SETTING_FIELDS) {
      expect(groups).toContain(field.group);
      expect(field.min).toBeLessThan(field.max);
      expect(RENTAL_SETTINGS_DEFAULTS[field.key]).toBeGreaterThanOrEqual(field.min);
      expect(RENTAL_SETTINGS_DEFAULTS[field.key]).toBeLessThanOrEqual(field.max);
    }
  });

  it('les valeurs par défaut sont celles du moteur et du schéma Prisma (elles ne dérivent pas)', () => {
    const schema = readFileSync(path.join(process.cwd(), 'prisma/schema.prisma'), 'utf8');
    const block = /model StoreSettings \{([\s\S]*?)\n\}/.exec(schema)?.[1] ?? '';
    for (const key of RENTAL_SETTING_KEYS) {
      const declared = new RegExp(`\\b${key}\\s+Int\\s+@default\\((\\d+)\\)`).exec(block);
      expect(declared, `${key} doit avoir un défaut dans schema.prisma`).not.toBeNull();
      expect(Number(declared?.[1])).toBe(RENTAL_SETTINGS_DEFAULTS[key]);
    }
    expect(RENTAL_SETTINGS_DEFAULTS.downPaymentPercent).toBe(DEFAULT_RENTAL_SETTINGS.downPaymentPercent);
    expect(RENTAL_SETTINGS_DEFAULTS.depositRefundHours).toBe(DEFAULT_DEPOSIT_REFUND_HOURS);
  });
});

describe('réglages de la location : schéma', () => {
  it('accepte les valeurs par défaut', () => {
    expect(rentalSettingsSchema.safeParse(RENTAL_SETTINGS_DEFAULTS).success).toBe(true);
  });

  it('refuse un pourcentage hors bornes, avec le nom du réglage dans le message', () => {
    const zero = rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, downPaymentPercent: 0 });
    expect(zero.success).toBe(false);
    if (!zero.success) expect(zero.error.flatten().fieldErrors.downPaymentPercent?.[0]).toContain('Acompte à la réservation');
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, latePenaltyPercent: 101 }).success).toBe(false);
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 0 }).success).toBe(false);
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, minLeadDaysCustom: 400 }).success).toBe(false);
  });

  it('une pénalité ou une part d’acompte rendue à 0 % est permise (aucune pénalité, rien de rendu)', () => {
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, latePenaltyPercent: 0, cancelRefundPercent: 0 }).success).toBe(true);
  });

  it('refuse un nombre à virgule, un texte, un champ manquant et un champ inconnu', () => {
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 12.5 }).success).toBe(false);
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: '48' }).success).toBe(false);
    const { holdHours: _omitted, ...incomplete } = RENTAL_SETTINGS_DEFAULTS;
    const missing = rentalSettingsSchema.safeParse(incomplete);
    expect(missing.success).toBe(false);
    if (!missing.success) expect(missing.error.flatten().fieldErrors.holdHours?.[0]).toContain('saisis un nombre');
    expect(rentalSettingsSchema.safeParse({ ...RENTAL_SETTINGS_DEFAULTS, waveNumber: '+2250100000000' }).success).toBe(false);
  });
});

describe('réglages de la location : fonctions pures', () => {
  it('pickRentalSettings complète avec les défauts et ignore ce qui n’est pas un nombre', () => {
    expect(pickRentalSettings({})).toEqual(RENTAL_SETTINGS_DEFAULTS);
    expect(pickRentalSettings({ holdHours: 72, latePenaltyPercent: null, minLeadDaysCustom: Number.NaN })).toEqual({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 72 });
  });

  it('diffRentalSettings ne retient que ce qui change, avec l’ancienne et la nouvelle valeur', () => {
    expect(diffRentalSettings(RENTAL_SETTINGS_DEFAULTS, RENTAL_SETTINGS_DEFAULTS)).toEqual([]);
    expect(diffRentalSettings(RENTAL_SETTINGS_DEFAULTS, { ...RENTAL_SETTINGS_DEFAULTS, holdHours: 72, downPaymentPercent: 30 })).toEqual([
      { key: 'downPaymentPercent', from: 50, to: 30 },
      { key: 'holdHours', from: 48, to: 72 },
    ]);
  });

  it('l’exemple de pénalité utilise le même arrondi que le décompte du retour', () => {
    expect(lateFeeExample({ latePenaltyPercent: 10 })).toEqual({ deposit: 40_000, perDay: 4_000 });
    expect(lateFeeExample({ latePenaltyPercent: 15 }, 33_333)).toEqual({ deposit: 33_333, perDay: 5_000 }); // 4 999,95 → 5 000
    expect(lateFeeExample({ latePenaltyPercent: 0 }).perDay).toBe(0);
  });

  it('describeHours dit les heures en jours quand c’est plus lisible', () => {
    expect(describeHours(5)).toBe('5 h');
    expect(describeHours(24)).toBe('1 jour');
    expect(describeHours(48)).toBe('2 jours');
    expect(describeHours(36)).toBe('1 jour et 12 h');
    expect(describeHours(-1)).toBe('');
  });
});
