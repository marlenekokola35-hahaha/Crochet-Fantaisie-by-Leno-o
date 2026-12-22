import { z } from 'zod';
import { MAX_PRODUCT_IMAGES } from '@/lib/constants/images';
import { PRODUCT_STATUSES } from '@/lib/constants/product';
import { GARMENTS } from '@/lib/shop/garment';
import { productImageSchema, slugSchema } from '@/lib/validation/product.schema';

// Saisie d'une robe depuis le back-office (CDC §7.1 « Robes », RM-42 à RM-45) : un MODÈLE (photos, description, tarifs, caution, consignes)
// et ses EXEMPLAIRES (une pièce physique par taille, avec son propre calendrier). Tous les montants sont des entiers en FCFA (RM-01).

const emptyToNull = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

/** Montant en FCFA, facultatif : vide = « à confirmer » (jamais compté comme 0, RM-03). */
const optionalAmount = (field: string, max = 10_000_000) =>
  z
    .number({ invalid_type_error: `Indique ${field} en chiffres.` })
    .int(`${field[0]?.toUpperCase() ?? ''}${field.slice(1)} doit être un nombre entier.`)
    .min(0, `${field[0]?.toUpperCase() ?? ''}${field.slice(1)} ne peut pas être négatif.`)
    .max(max, 'Montant trop élevé.')
    .nullish()
    .transform((value) => value ?? null);

/** Référence visible sur la fiche et dans le contrat (RM-45) : R001, R002… */
export const referenceSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim().toUpperCase() : value),
  z
    .string()
    .max(20, 'La référence est trop longue (20 caractères maximum).')
    .regex(/^[A-Z0-9][A-Z0-9-]*$/, 'Lettres, chiffres et tirets uniquement (exemple : R001).')
    .nullish()
    .transform((value) => value ?? null),
);

/** Mesures d'un exemplaire, en cm : { poitrine: 92, taille: 70 }. Affichées telles quelles sur la fiche. */
export const measurementsSchema = z
  .record(z.string().trim().min(1).max(30), z.union([z.number().min(0).max(1000), z.string().trim().min(1).max(30)]))
  .refine((value) => Object.keys(value).length <= 12, '12 mesures maximum par exemplaire.')
  .nullish()
  .transform((value) => (value && Object.keys(value).length > 0 ? value : null));

export const dressVariantSchema = z.object({
  /** Absent à la création de l'exemplaire. Présent : on met à jour CETTE pièce, jamais une copie (ses réservations restent liées). */
  id: z.string().min(1).max(64).optional(),
  /** Taille affichée (« 38 », « M », « Standard »). Sert aussi de libellé de l'exemplaire. */
  size: z.string({ required_error: 'Indique la taille.' }).trim().min(1, 'Indique la taille.').max(30, 'Taille trop longue (30 caractères maximum).'),
  measurements: measurementsSchema,
  isAdjustable: z.boolean().default(false),
  /** « En confection », « Bon état »… (RM-46). Libre. */
  condition: emptyToNull(60),
  /** Battement entre le retour et la remise en location, en heures (RM-09, RM-49 : 24 h par défaut). */
  bufferHours: z
    .number({ invalid_type_error: 'Indique le battement en heures.' })
    .int('Le battement doit être un nombre entier d’heures.')
    .min(0, 'Le battement ne peut pas être négatif.')
    .max(240, 'Battement trop long (240 h maximum).')
    .default(24),
  notes: emptyToNull(2000),
  /** Décoché : l'exemplaire n'est plus proposé (il reste dans l'historique des réservations). */
  isActive: z.boolean().default(true),
});

export const dressInputSchema = z
  .object({
    name: z.string({ required_error: 'Donne un nom à la robe.' }).trim().min(2, 'Le nom est trop court.').max(120, 'Le nom est trop long.'),
    slug: slugSchema.optional(),
    reference: referenceSchema,
    description: z.string({ required_error: 'Ajoute une description.' }).trim().min(1, 'Ajoute une description.').max(5000),
    /** Une occasion par ligne (RM-42) : mariage, gala… */
    occasions: z.array(z.string().trim().min(1).max(40)).max(12, '12 occasions maximum.').default([]),
    careInstructions: emptyToNull(3000),

    price24h: optionalAmount('le prix pour 24 h'),
    pricePerExtraDay: optionalAmount('le prix par 24 h supplémentaire'),
    pricePhotoShoot: optionalAmount('le forfait shooting'),
    pricePhotoHalfDay: optionalAmount('le forfait demi-journée'),
    pricePhotoExtraHour: optionalAmount('le prix de l’heure supplémentaire'),
    /** Caution (D-08 : 30 000 à 50 000 FCFA selon la valeur de la robe). Non bornée ici : la décision revient à Leno'o. */
    depositAmount: optionalAmount('la caution'),
    /** Valeur de remplacement, due en cas de perte (D-33). Jamais publique. */
    replacementValue: optionalAmount('la valeur de remplacement'),
    /** Prix d'achat (bouton « Acheter », v0.21). Vide = « sur demande » : Leno'o confirme le prix sur WhatsApp. */
    purchasePrice: optionalAmount('le prix d’achat'),
    /** Pastille de couleur (#RRGGBB), facultative. */
    colorHex: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, 'La couleur s’écrit #RRGGBB (exemple : #2E7D32).')
      .nullish()
      .transform((value) => (value ? value.toUpperCase() : null)),
    /** Type de pièce : robe, chemise ou ensemble (v0.47). */
    garment: z.enum(GARMENTS).default('DRESS'),
    /** Collection (catégorie) de la robe, facultative. */
    categoryId: z
      .string()
      .trim()
      .max(64)
      .nullish()
      .transform((value) => (value ? value : null)),

    status: z.enum(PRODUCT_STATUSES, { required_error: 'Choisis un statut.' }),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    seoTitle: emptyToNull(70),
    metaDescription: emptyToNull(160),
    images: z.array(productImageSchema).max(MAX_PRODUCT_IMAGES, `${MAX_PRODUCT_IMAGES} photos maximum.`),
    variants: z.array(dressVariantSchema).max(20, '20 exemplaires maximum.').default([]),
  })
  .superRefine((value, context) => {
    if (value.status === 'PUBLISHED') {
      // Une robe publiée doit pouvoir être réservée en ligne : le serveur refuse une demande sans tarif ni caution (RM-03, D-32).
      if (value.images.length === 0) context.addIssue({ code: 'custom', path: ['images'], message: 'Ajoute au moins une photo avant de publier.' });
      if (value.price24h === null) context.addIssue({ code: 'custom', path: ['price24h'], message: 'Indique le prix pour 24 h avant de publier.' });
      if (value.depositAmount === null) context.addIssue({ code: 'custom', path: ['depositAmount'], message: 'Indique la caution avant de publier (0 s’il n’y en a pas).' });
      if (!value.variants.some((variant) => variant.isActive)) context.addIssue({ code: 'custom', path: ['variants'], message: 'Ajoute au moins un exemplaire (une taille) avant de publier.' });
    }
    const publicIds = value.images.map((image) => image.publicId);
    if (new Set(publicIds).size !== publicIds.length) context.addIssue({ code: 'custom', path: ['images'], message: 'La même photo est présente deux fois.' });
    const sizes = value.variants.map((variant) => variant.size.toLowerCase());
    if (new Set(sizes).size !== sizes.length) context.addIssue({ code: 'custom', path: ['variants'], message: 'Chaque exemplaire doit avoir une taille différente.' });
    const ids = value.variants.flatMap((variant) => (variant.id ? [variant.id] : []));
    if (new Set(ids).size !== ids.length) context.addIssue({ code: 'custom', path: ['variants'], message: 'Un exemplaire apparaît deux fois.' });
  });

/** Ce que le navigateur envoie. */
export type DressFormInput = z.input<typeof dressInputSchema>;
/** Ce que le serveur manipule, après validation et normalisation. */
export type DressData = z.output<typeof dressInputSchema>;
export type DressVariantData = z.output<typeof dressVariantSchema>;
