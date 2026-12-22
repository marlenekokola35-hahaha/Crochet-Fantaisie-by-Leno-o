import type { Garment } from '@/lib/shop/garment';
import type { ProductStatusValue } from '@/lib/constants/product';
import { parseFcfaInput } from '@/lib/money';
import type { ProductImageInput } from '@/lib/validation/product.schema';
import type { DressFormInput } from '@/lib/validation/dress.schema';

// Logique pure du formulaire « Robe » du back-office : valeurs de saisie ↔ charge utile. Rien ici ne touche au DOM.

export interface VariantFormValues {
  /** Absent tant que l'exemplaire n'est pas enregistré. */
  id?: string;
  /** Clé React stable : l'identifiant, ou un numéro pour un exemplaire pas encore enregistré. */
  key: string;
  size: string;
  /** Une mesure par ligne : « poitrine: 92 » (en cm). */
  measurements: string;
  isAdjustable: boolean;
  condition: string;
  bufferHours: string;
  notes: string;
  isActive: boolean;
  /** Vrai si l'exemplaire a déjà servi (réservation ou blocage) : on ne le supprime pas, on le désactive. */
  isUsed: boolean;
}

export interface DressFormValues {
  name: string;
  slug: string;
  reference: string;
  description: string;
  /** Une occasion par ligne. */
  occasions: string;
  careInstructions: string;
  price24h: string;
  pricePerExtraDay: string;
  pricePhotoShoot: string;
  pricePhotoHalfDay: string;
  pricePhotoExtraHour: string;
  depositAmount: string;
  replacementValue: string;
  purchasePrice: string;
  colorHex: string;
  garment: Garment;
  categoryId: string;
  status: ProductStatusValue;
  sortOrder: string;
  seoTitle: string;
  metaDescription: string;
  images: ProductImageInput[];
  variants: VariantFormValues[];
}

/** Ce que la page serveur donne au formulaire pour une robe existante. */
export interface DressFormInitial {
  id: string;
  name: string;
  slug: string;
  reference: string | null;
  description: string;
  occasions: string[];
  careInstructions: string | null;
  price24h: number | null;
  pricePerExtraDay: number | null;
  pricePhotoShoot: number | null;
  pricePhotoHalfDay: number | null;
  pricePhotoExtraHour: number | null;
  depositAmount: number | null;
  replacementValue: number | null;
  purchasePrice?: number | null;
  colorHex?: string | null;
  garment?: Garment;
  categoryId?: string | null;
  status: ProductStatusValue;
  sortOrder: number;
  seoTitle: string | null;
  metaDescription: string | null;
  images: ProductImageInput[];
  variants: Array<{
    id: string;
    size: string | null;
    label: string;
    measurements: unknown;
    isAdjustable: boolean;
    condition: string | null;
    bufferHours: number;
    notes: string | null;
    isActive: boolean;
    isUsed: boolean;
  }>;
}

/** Valeur par défaut du battement entre deux locations (RM-49) : 24 h. */
export const DEFAULT_BUFFER_HOURS = 24;

const amountText = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));

/** { poitrine: 92, taille: 70 } → « poitrine: 92 ⏎ taille: 70 » */
export function measurementsToText(measurements: unknown): string {
  if (typeof measurements !== 'object' || measurements === null || Array.isArray(measurements)) return '';
  return Object.entries(measurements as Record<string, unknown>)
    .filter(([, value]) => typeof value === 'number' || typeof value === 'string')
    .map(([name, value]) => `${name}: ${String(value)}`)
    .join('\n');
}

/**
 * « poitrine: 92 ⏎ taille 70 cm » → { poitrine: 92, taille: '70 cm' }. Un nombre seul devient un nombre ; le reste reste du texte.
 * Les lignes sans nom ou sans valeur sont ignorées ; une ligne sans « : » sépare au premier espace.
 */
export function textToMeasurements(text: string): Record<string, number | string> | null {
  const result: Record<string, number | string> = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    const split = colon >= 0 ? colon : line.indexOf(' ');
    if (split <= 0) continue;
    const name = line.slice(0, split).trim();
    const value = line.slice(split + 1).trim();
    if (!name || !value) continue;
    result[name] = /^\d+([.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : value;
  }
  return Object.keys(result).length > 0 ? result : null;
}

let newVariantCounter = 0;

export const emptyVariant = (): VariantFormValues => {
  newVariantCounter += 1;
  return { key: `new-${newVariantCounter}`, size: '', measurements: '', isAdjustable: false, condition: '', bufferHours: String(DEFAULT_BUFFER_HOURS), notes: '', isActive: true, isUsed: false };
};

export function toDressFormValues(initial?: DressFormInitial): DressFormValues {
  return {
    name: initial?.name ?? '',
    slug: initial?.slug ?? '',
    reference: initial?.reference ?? '',
    description: initial?.description ?? '',
    occasions: initial?.occasions.join('\n') ?? '',
    careInstructions: initial?.careInstructions ?? '',
    price24h: amountText(initial?.price24h),
    pricePerExtraDay: amountText(initial?.pricePerExtraDay),
    pricePhotoShoot: amountText(initial?.pricePhotoShoot),
    pricePhotoHalfDay: amountText(initial?.pricePhotoHalfDay),
    pricePhotoExtraHour: amountText(initial?.pricePhotoExtraHour),
    depositAmount: amountText(initial?.depositAmount),
    replacementValue: amountText(initial?.replacementValue),
    purchasePrice: amountText(initial?.purchasePrice),
    colorHex: initial?.colorHex ?? '',
    garment: initial?.garment ?? 'DRESS',
    categoryId: initial?.categoryId ?? '',
    status: initial?.status ?? 'DRAFT',
    sortOrder: String(initial?.sortOrder ?? 0),
    seoTitle: initial?.seoTitle ?? '',
    metaDescription: initial?.metaDescription ?? '',
    images: initial?.images ?? [],
    variants: (initial?.variants ?? []).map((variant) => ({
      id: variant.id,
      key: variant.id,
      size: variant.size ?? variant.label,
      measurements: measurementsToText(variant.measurements),
      isAdjustable: variant.isAdjustable,
      condition: variant.condition ?? '',
      bufferHours: String(variant.bufferHours),
      notes: variant.notes ?? '',
      isActive: variant.isActive,
      isUsed: variant.isUsed,
    })),
  };
}

const AMOUNT_FIELDS = ['price24h', 'pricePerExtraDay', 'pricePhotoShoot', 'pricePhotoHalfDay', 'pricePhotoExtraHour', 'depositAmount', 'replacementValue', 'purchasePrice'] as const;
export type AmountField = (typeof AMOUNT_FIELDS)[number];

const AMOUNT_ERRORS: Record<AmountField, string> = {
  price24h: 'Indique le prix en FCFA (chiffres), ou laisse vide s’il est à confirmer.',
  pricePerExtraDay: 'Indique le prix en FCFA (chiffres), ou laisse vide.',
  pricePhotoShoot: 'Indique le forfait en FCFA (chiffres), ou laisse vide.',
  pricePhotoHalfDay: 'Indique le forfait en FCFA (chiffres), ou laisse vide.',
  pricePhotoExtraHour: 'Indique le prix en FCFA (chiffres), ou laisse vide.',
  depositAmount: 'Indique la caution en FCFA (chiffres). 0 si la robe n’en a pas.',
  replacementValue: 'Indique la valeur en FCFA (chiffres), ou laisse vide.',
  purchasePrice: 'Indique le prix d’achat en FCFA (chiffres), ou laisse vide (sur demande).',
};

export type DressFieldErrors = Record<string, string[]>;

/**
 * Valeurs saisies → charge utile. Un montant vide devient `null` (« à confirmer », jamais 0) ; un montant illisible est refusé
 * avant l'envoi, avec un message sur le champ. Le serveur revalide tout.
 */
export function buildDressPayload(values: DressFormValues): { payload: DressFormInput; errors: DressFieldErrors } {
  const errors: DressFieldErrors = {};
  const amounts = {} as Record<AmountField, number | null>;
  for (const field of AMOUNT_FIELDS) {
    const text = values[field].trim();
    if (text === '') amounts[field] = null;
    else {
      const parsed = parseFcfaInput(text);
      if (parsed === null) errors[field] = [AMOUNT_ERRORS[field]];
      amounts[field] = parsed;
    }
  }

  const variants = values.variants.map((variant, index) => {
    const buffer = variant.bufferHours.trim() === '' ? DEFAULT_BUFFER_HOURS : Number(variant.bufferHours.replace(/\s/g, ''));
    if (!Number.isInteger(buffer)) errors[`variants.${index}.bufferHours`] = ['Indique un nombre d’heures entier.'];
    return {
      ...(variant.id ? { id: variant.id } : {}),
      size: variant.size,
      measurements: textToMeasurements(variant.measurements),
      isAdjustable: variant.isAdjustable,
      condition: variant.condition.trim() || null,
      bufferHours: Number.isInteger(buffer) ? buffer : DEFAULT_BUFFER_HOURS,
      notes: variant.notes.trim() || null,
      isActive: variant.isActive,
    };
  });

  const sortOrder = values.sortOrder.trim() === '' ? 0 : parseFcfaInput(values.sortOrder);
  if (sortOrder === null) errors.sortOrder = ['Indique un nombre.'];

  const payload: DressFormInput = {
    name: values.name,
    ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
    reference: values.reference,
    description: values.description,
    occasions: values.occasions.split('\n').map((line) => line.trim()).filter(Boolean),
    careInstructions: values.careInstructions.trim() || null,
    price24h: amounts.price24h,
    pricePerExtraDay: amounts.pricePerExtraDay,
    pricePhotoShoot: amounts.pricePhotoShoot,
    pricePhotoHalfDay: amounts.pricePhotoHalfDay,
    pricePhotoExtraHour: amounts.pricePhotoExtraHour,
    depositAmount: amounts.depositAmount,
    replacementValue: amounts.replacementValue,
    purchasePrice: amounts.purchasePrice,
    colorHex: values.colorHex.trim() || null,
    garment: values.garment,
    categoryId: values.categoryId.trim() || null,
    status: values.status,
    sortOrder: sortOrder ?? 0,
    seoTitle: values.seoTitle.trim() || null,
    metaDescription: values.metaDescription.trim() || null,
    images: values.images,
    variants,
  };
  return { payload, errors };
}
