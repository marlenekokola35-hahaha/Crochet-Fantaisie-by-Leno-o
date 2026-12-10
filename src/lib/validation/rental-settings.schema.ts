import { z } from 'zod';
import { RENTAL_SETTING_FIELDS, type RentalSettingField, type RentalSettingKey } from '@/lib/rental/desk/settings';

// Réglages de la location (CDC §7.1, étape 7). Les bornes viennent des métadonnées de `rental/desk/settings.ts` : le formulaire, le serveur et
// les tests lisent la même source. Tous les champs sont obligatoires : un enregistrement remplace les dix réglages d'un coup.

const numberField = (field: RentalSettingField) =>
  z
    .number({ message: `${field.label} : saisis un nombre.` })
    .int(`${field.label} : un nombre entier, sans virgule.`)
    .min(field.min, `${field.label} : au moins ${field.min}.`)
    .max(field.max, `${field.label} : au plus ${field.max}.`);

const shape = Object.fromEntries(RENTAL_SETTING_FIELDS.map((field) => [field.key, numberField(field)])) as { [K in RentalSettingKey]: ReturnType<typeof numberField> };

export const rentalSettingsSchema = z.object(shape).strict();

export type RentalSettingsInput = z.output<typeof rentalSettingsSchema>;
export type RentalSettingsPayload = z.input<typeof rentalSettingsSchema>;
