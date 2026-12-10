import { z } from 'zod';
import { IDEMPOTENCY_KEY_PATTERN } from '@/lib/constants/order';
import { DELIVERY_POSITION_REQUIRED, MAX_RENTAL_SLOTS, MAX_RESERVATION_LINES, RENTAL_MODES, RESERVATION_LIMITS } from '@/lib/constants/reservation';
import { parseDeliveryPosition } from '@/lib/rental/delivery-position';
import { parseDay, TIME_PATTERN } from '@/lib/rental/request';
import { DEFAULT_DIAL_CODE, normalizePhone } from '@/lib/shop/phone';
import { FULL_NAME_MESSAGE, isFullName, normalizeFullName } from './full-name';
import { deliveryPositionShape, refineDeliveryPosition } from './reservation-contact.schema';
import { optionalEmail, optionalLine, optionalParagraph, requiredLine } from './text-fields';

// Schémas de la demande de réservation (CDC §3.4, §8.3) : le MÊME code valide le formulaire (confort) et le serveur (vérité).
// Aucun prix, aucun total, aucune date de fin n'est accepté : le serveur relit les tarifs en base et calcule le retour
// (RM-02). Les clés inconnues sont ignorées. Les dates sont celles du calendrier : un jour, une heure et un nombre de
// tranches de 24 h (RM-06, RM-48).

const TERMS_MESSAGE = 'Cochez la case pour accepter les conditions de location.';
const CONFIRM_MESSAGE = 'Cochez la case pour confirmer votre demande.';

const mustBeTrue = (message: string) => z.boolean({ required_error: message, invalid_type_error: message }).refine((value) => value === true, message);

const quoteShape = {
  /** Une ou plusieurs robes (D-20), désignées par leur exemplaire : jamais un prix. */
  items: z
    .array(z.object({ variantId: z.string({ required_error: 'Choisissez une robe.' }).trim().min(1, 'Choisissez une robe.').max(64) }))
    .min(1, 'Choisissez au moins une robe.')
    .max(MAX_RESERVATION_LINES, `${MAX_RESERVATION_LINES} robes au maximum par demande.`),
  mode: z.enum(RENTAL_MODES).default('EVENT'),
  /** Jour de livraison choisi dans le calendrier, « AAAA-MM-JJ ». */
  pickupDay: z
    .string({ required_error: 'Choisissez vos dates dans le calendrier.', invalid_type_error: 'Choisissez vos dates dans le calendrier.' })
    .refine((value) => parseDay(value) !== null, 'Date de livraison invalide.'),
  /** Heure de livraison, « HH:MM » (heure de Bouaké). Le retour a lieu à la même heure (RM-06). */
  pickupTime: z
    .string({ required_error: 'Indiquez l’heure de livraison.', invalid_type_error: 'Indiquez l’heure de livraison.' })
    .regex(TIME_PATTERN, 'Heure invalide (exemple : 10:00).'),
  /** Nombre de tranches de 24 h (RM-06). */
  slots: z
    .number({ required_error: 'Choisissez la durée dans le calendrier.', invalid_type_error: 'Choisissez la durée dans le calendrier.' })
    .int('La durée doit être un nombre entier de jours.')
    .min(1, 'La durée minimale est de 24 h.')
    .max(MAX_RENTAL_SLOTS, `La durée maximale est de ${MAX_RENTAL_SLOTS} jours.`),
};

/** P-08 : les robes d'une demande portent les mêmes dates ; une même robe ne s'y trouve qu'une fois. */
function refineDistinctItems(value: { items: { variantId: string }[] }, context: z.RefinementCtx): void {
  const ids = value.items.map((item) => item.variantId);
  if (new Set(ids).size !== ids.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['items'], message: 'Une robe apparaît deux fois dans la demande.' });
}

/** Devis : ce qu'il faut pour calculer le récapitulatif, sans les coordonnées de la cliente. */
export const quoteInputSchema = z.object(quoteShape).superRefine(refineDistinctItems);

export const reservationInputSchema = z
  .object({
    ...quoteShape,
    /** RM-16 : une clé par tentative ; un double clic ne crée qu'une réservation. */
    idempotencyKey: z.string({ required_error: 'Clé de demande manquante.' }).regex(IDEMPOTENCY_KEY_PATTERN, 'Clé de demande invalide.'),
    occasion: optionalLine(RESERVATION_LIMITS.occasion),

    /** « Nom complet » : nom et prénom dans un seul champ, au moins deux mots (décision de Leno'o du 7 déc. 2026). */
    fullName: requiredLine(2, RESERVATION_LIMITS.fullName, 'Indiquez votre nom et prénom.', 'Votre nom doit compter au moins 2 caractères.')
      // Pas de `.transform` ici : une transformation sur un champ invalide abandonne tout l'objet (zod) et ferait perdre les autres
      // erreurs (téléphone…). Les espaces du nom sont normalisés dans la transformation finale.
      .refine(isFullName, FULL_NAME_MESSAGE),
    phoneDialCode: z.string().trim().max(8).default(DEFAULT_DIAL_CODE),
    phone: z
      .string({ required_error: 'Indiquez votre numéro de téléphone.', invalid_type_error: 'Indiquez votre numéro de téléphone.' })
      .trim()
      .min(1, 'Indiquez votre numéro de téléphone.')
      .max(RESERVATION_LIMITS.phone, 'Ce numéro de téléphone est trop long.'),
    email: optionalEmail(RESERVATION_LIMITS.email),

    /** La robe est livrée chez la cliente, à Bouaké (D-38, RM-20, RM-37) : commune, quartier et adresse obligatoires (deux niveaux, décision du 7 déc. 2026). */
    commune: requiredLine(2, RESERVATION_LIMITS.commune, 'Indiquez votre commune.'),
    neighborhood: requiredLine(2, RESERVATION_LIMITS.neighborhood, 'Indiquez votre quartier à Bouaké.'),
    address: requiredLine(5, RESERVATION_LIMITS.address, 'Indiquez votre adresse de livraison.', 'Précisez votre adresse (rue, repère connu…).'),
    /** Position GPS FACULTATIVE (bouton « Utiliser ma position ») : la paire est complète ou absente. */
    ...deliveryPositionShape,
    customerNote: optionalParagraph(RESERVATION_LIMITS.note),

    /** RM-20 : deux cases obligatoires, contrôlées aussi par le serveur. */
    termsAccepted: mustBeTrue(TERMS_MESSAGE),
    infoConfirmed: mustBeTrue(CONFIRM_MESSAGE),

    /** Champ piège (honeypot) : invisible pour un humain, rempli par les robots. */
    companyFax: z.string().max(200).optional(),
  })
  .superRefine((value, context) => {
    refineDistinctItems(value, context);
    refineDeliveryPosition(value, context, DELIVERY_POSITION_REQUIRED);
    // Vérifié ici (et non seulement dans la transformation) pour que TOUTES les erreurs sortent en une seule fois :
    // une transformation ne s'exécute que si le reste du formulaire est déjà valide.
    const phone = normalizePhone(value.phoneDialCode, value.phone);
    if (!phone.ok && value.phone.length > 0) context.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: phone.message });
  })
  .transform((value, context) => {
    const phone = normalizePhone(value.phoneDialCode, value.phone);
    if (!phone.ok) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: phone.message });
      return z.NEVER;
    }
    const position = parseDeliveryPosition(value.deliveryLatitude, value.deliveryLongitude);
    // `deliveryPosition` : paire validée et arrondie, ou null (le schéma a déjà refusé une paire incomplète ou invalide).
    return { ...value, fullName: normalizeFullName(value.fullName), phoneE164: phone.e164, deliveryPosition: position.ok ? position.position : null };
  });

/** Ce que le serveur reçoit après validation (téléphone normalisé, champs vides retirés). */
export type ReservationInput = z.output<typeof reservationInputSchema>;
/** Ce que le navigateur envoie. */
export type ReservationPayload = z.input<typeof reservationInputSchema>;
export type QuoteInput = z.output<typeof quoteInputSchema>;
export type QuotePayload = z.input<typeof quoteInputSchema>;
