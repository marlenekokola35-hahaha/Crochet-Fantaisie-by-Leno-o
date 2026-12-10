import { z } from 'zod';
import { ID_TYPES } from '@/lib/constants/reservation-admin';
import { CHARGE_KINDS, INSPECTION_OUTCOMES, MANUAL_PAYMENT_KINDS, PAYMENT_METHODS } from '@/lib/rental/desk/labels';
import { INSPECTION_NOTE_MAX, MAX_INSPECTION_PHOTOS } from '@/lib/rental/desk/inspection';
import { MAX_PAYMENT_AMOUNT } from '@/lib/rental/desk/ledger';
import { parseDay } from '@/lib/rental/request';
import { productImageSchema } from '@/lib/validation/product.schema';
import { optionalLine, optionalParagraph, requiredLine } from './text-fields';

// Actions du back-office sur une réservation (CDC §7.1, §19.4). Une seule route accepte ces actions ; le champ `action` choisit le schéma.
// Le serveur revérifie tout (RM-02) : aucun montant calculé n'est cru, aucun statut n'est saisi.

const amount = (label: string, min = 0) =>
  z
    .number({ required_error: `Indique ${label}.`, invalid_type_error: `Indique ${label} en chiffres.` })
    .int(`${label[0]?.toUpperCase() ?? ''}${label.slice(1)} doit être un nombre entier de FCFA.`)
    .min(min, min > 0 ? `${label[0]?.toUpperCase() ?? ''}${label.slice(1)} doit être supérieur à 0.` : `${label[0]?.toUpperCase() ?? ''}${label.slice(1)} ne peut pas être négatif.`)
    .max(MAX_PAYMENT_AMOUNT, 'Montant trop élevé : vérifie les zéros.');

/** Jour « AAAA-MM-JJ » (date d'un paiement reçu). */
const dayString = z.string().refine((value) => parseDay(value) !== null, 'Date invalide.');

export const TRANSITION_TARGETS = ['IN_PRODUCTION', 'READY', 'PICKED_UP', 'RETURNED', 'CLOSED'] as const;

const reason = requiredLine(3, 200, 'Indique le motif.', 'Le motif doit compter au moins 3 caractères.');
const methodField = z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: 'Choisis le mode de paiement.' }) });

const reservationActionShape = z.discriminatedUnion('action', [
  z.object({ action: z.literal('transition'), to: z.enum(TRANSITION_TARGETS), note: optionalLine(200) }),
  z.object({
    action: z.literal('payment'),
    kind: z.enum(MANUAL_PAYMENT_KINDS, { errorMap: () => ({ message: 'Choisis le type de paiement.' }) }),
    method: methodField,
    amount: amount('le montant', 1),
    /** Jour de réception ; vide = maintenant. */
    receivedOn: dayString.optional(),
    providerRef: optionalLine(60),
    note: optionalLine(200),
  }),
  z.object({ action: z.literal('void-payment'), paymentId: z.string().trim().min(1).max(64), reason }),
  z.object({
    action: z.literal('adjust'),
    discountAmount: amount('la remise'),
    discountReason: optionalLine(120),
    /** null = frais « à confirmer » (RM-03) ; 0 = livraison offerte. */
    deliveryFee: amount('les frais de livraison').nullable(),
  }),
  z.object({
    action: z.literal('checks'),
    idChecked: z.boolean(),
    idType: z.enum(ID_TYPES).nullish(),
    contractSigned: z.boolean(),
  }),
  z.object({ action: z.literal('note'), note: optionalParagraph(1000) }),
  z.object({
    action: z.literal('cancel'),
    reason,
    downPaymentRefund: amount('le remboursement de l’acompte'),
    depositRefund: amount('la restitution de la caution'),
    extraRefund: amount('le remboursement du solde'),
    method: methodField,
    /** Obligatoire quand Leno'o s'écarte du montant calculé (RM-28) : vérifié par le serveur. */
    adjustmentNote: optionalLine(200),
  }),
  z.object({
    action: z.literal('inspection'),
    itemId: z.string().trim().min(1).max(64),
    stage: z.enum(['DEPARTURE', 'RETURN']),
    photos: z.array(productImageSchema).max(MAX_INSPECTION_PHOTOS, `${MAX_INSPECTION_PHOTOS} photos au maximum par contrôle.`),
    outcome: z.enum(INSPECTION_OUTCOMES),
    damageAmount: amount('le coût de la réparation').nullish(),
    cleaningAmount: amount('les frais d’entretien').nullish(),
    notes: optionalParagraph(INSPECTION_NOTE_MAX),
  }),
  z.object({
    action: z.literal('settle'),
    charges: z
      .array(
        z.object({
          kind: z.enum(CHARGE_KINDS),
          itemId: z.string().trim().min(1).max(64).nullish(),
          amount: amount('le montant'),
          note: reason,
        }),
      )
      .max(20),
  }),
  z.object({ action: z.literal('extend-hold'), hours: z.number().int().min(1, 'Au moins 1 heure.').max(168, 'Une semaine au maximum.') }),
  z.object({ action: z.literal('reissue-contract') }),
]);

/** Règles qui croisent plusieurs champs d'une action (non portées par l'union : zod exige des objets simples). */
export const reservationActionSchema = reservationActionShape.superRefine((value, context) => {
  if (value.action === 'checks' && value.idChecked && !value.idType) context.addIssue({ code: 'custom', path: ['idType'], message: 'Indique le type de pièce vérifiée.' });
  if (value.action === 'inspection') {
    if (value.stage === 'DEPARTURE' && value.outcome !== 'GOOD') context.addIssue({ code: 'custom', path: ['outcome'], message: 'Au départ, la robe est livrée en bon état.' });
    const publicIds = value.photos.map((photo) => photo.publicId);
    if (new Set(publicIds).size !== publicIds.length) context.addIssue({ code: 'custom', path: ['photos'], message: 'La même photo est présente deux fois.' });
  }
});

export type ReservationAction = z.output<typeof reservationActionSchema>;
export type ReservationActionPayload = z.input<typeof reservationActionSchema>;
export type ActionOf<Name extends ReservationAction['action']> = Extract<ReservationAction, { action: Name }>;
