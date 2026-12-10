import { percentOf } from './amounts';
import type { RentalPaymentMethodValue } from './labels';

// Commande de création (CDC RM-47, RM-52, RM-53, D-37, D-40) : un parcours DISTINCT de la location. Ni calendrier, ni caution, ni occupation.
//   Demandée → Avance reçue (50 %) → En confection → Vidéo envoyée → Solde reçu (50 %) → Livrée → Clôturée   (sortie : Annulée)
// ❓ Délai de confection et remise hors Bouaké : à confirmer avec la cliente (CDC §14.1-20). Rien n'est inventé ici.

export const CREATION_STATUS_VALUES = ['REQUESTED', 'ADVANCE_RECEIVED', 'IN_PRODUCTION', 'VIDEO_SENT', 'BALANCE_RECEIVED', 'DELIVERED', 'CLOSED', 'CANCELLED'] as const;
export type CreationStatusValue = (typeof CREATION_STATUS_VALUES)[number];

export const CREATION_STATUS_LABELS: Record<CreationStatusValue, string> = {
  REQUESTED: 'Demandée',
  ADVANCE_RECEIVED: 'Avance reçue',
  IN_PRODUCTION: 'En confection',
  VIDEO_SENT: 'Vidéo envoyée',
  BALANCE_RECEIVED: 'Solde reçu',
  DELIVERED: 'Livrée',
  CLOSED: 'Clôturée',
  CANCELLED: 'Annulée',
};

export const CREATION_STATUS_BADGES: Record<CreationStatusValue, string> = {
  REQUESTED: 'badge-warn',
  ADVANCE_RECEIVED: 'badge-ok',
  IN_PRODUCTION: 'badge-ok',
  VIDEO_SENT: 'badge-ok',
  BALANCE_RECEIVED: 'badge-ok',
  DELIVERED: 'badge-warn',
  CLOSED: 'badge-muted',
  CANCELLED: 'badge-void',
};

export const FINAL_CREATION_STATUSES: readonly CreationStatusValue[] = ['CLOSED', 'CANCELLED'];

export type CreationPaymentKindValue = 'ADVANCE' | 'BALANCE' | 'REFUND';
export const CREATION_PAYMENT_KINDS = ['ADVANCE', 'BALANCE', 'REFUND'] as const satisfies readonly CreationPaymentKindValue[];
export const CREATION_PAYMENT_KIND_LABELS: Record<CreationPaymentKindValue, string> = { ADVANCE: 'Avance', BALANCE: 'Solde', REFUND: 'Remboursement' };

/** Avance due à la création : `creationAdvancePercent` % du prix convenu (50 %, D-40), figée sur la commande. */
export const advanceFor = (totalAmount: number, percent: number): number => percentOf(totalAmount, percent);

export interface CreationLine {
  kind: CreationPaymentKindValue;
  amount: number;
  voided: boolean;
}

export interface CreationFigures {
  status: CreationStatusValue;
  totalAmount: number;
  advanceAmount: number;
}

export interface CreationSummary {
  advanceReceived: number;
  balanceReceived: number;
  received: number;
  refunded: number;
  /** Reste à encaisser pour atteindre le prix convenu. */
  outstanding: number;
  advanceOutstanding: number;
  advancePaid: boolean;
  fullyPaid: boolean;
}

const sum = (lines: readonly CreationLine[], kind: CreationPaymentKindValue): number => lines.filter((line) => !line.voided && line.kind === kind).reduce((total, line) => total + line.amount, 0);

export function summarizeCreation(order: CreationFigures, lines: readonly CreationLine[]): CreationSummary {
  const advanceReceived = sum(lines, 'ADVANCE');
  const balanceReceived = sum(lines, 'BALANCE');
  const received = advanceReceived + balanceReceived;
  return {
    advanceReceived,
    balanceReceived,
    received,
    refunded: sum(lines, 'REFUND'),
    outstanding: Math.max(0, order.totalAmount - received),
    advanceOutstanding: Math.max(0, order.advanceAmount - received),
    advancePaid: received >= order.advanceAmount,
    fullyPaid: received >= order.totalAmount,
  };
}

const fcfa = (amount: number): string => `${new Intl.NumberFormat('fr-FR').format(amount).replace(/[\u202f\u00a0]/g, ' ')} FCFA`;
export type CreationCheck = { ok: true } | { ok: false; message: string };
const refuse = (message: string): CreationCheck => ({ ok: false, message });

export function checkCreationPayment(order: CreationFigures, summary: CreationSummary, kind: CreationPaymentKindValue, amount: number): CreationCheck {
  if (!Number.isInteger(amount) || amount <= 0) return refuse('Le montant doit être un nombre entier de FCFA, supérieur à 0.');
  if (amount > 10_000_000) return refuse('Montant trop élevé : vérifie les zéros.');
  const { status } = order;
  if (kind === 'ADVANCE') {
    if (status !== 'REQUESTED') return refuse('L’avance se reçoit avant la confection, quand la commande est « Demandée ».');
    if (summary.advanceOutstanding === 0) return refuse('L’avance est déjà reçue en entier : le solde se règle après l’envoi de la vidéo.');
    if (amount > summary.outstanding) return refuse(`Il reste ${fcfa(summary.outstanding)} à payer.`);
    return { ok: true };
  }
  if (kind === 'BALANCE') {
    if (status !== 'VIDEO_SENT') return refuse('Le solde se règle après l’envoi de la vidéo de la tenue terminée (RM-52).');
    if (summary.outstanding === 0) return refuse('La commande est déjà soldée.');
    if (amount > summary.outstanding) return refuse(`Il reste ${fcfa(summary.outstanding)} à payer.`);
    return { ok: true };
  }
  if (status === 'CLOSED') return refuse('Cette commande est clôturée.');
  const refundable = summary.received - summary.refunded;
  if (refundable <= 0) return refuse('Aucun paiement à rembourser.');
  if (amount > refundable) return refuse(`Tu ne peux pas rembourser plus que ce qui a été reçu (${fcfa(refundable)}).`);
  return { ok: true };
}

export interface CreationTransition {
  to: CreationStatusValue;
  label: string;
  blocked: string[];
}

/**
 * Passages proposés à la main. « Avance reçue » et « Solde reçu » ne figurent pas : ils se déclenchent à la réception du paiement, qui est la
 * seule preuve (RM-52 : « la commande est validée à sa réception »). La livraison exige le solde reçu avant (D-40).
 */
export function creationTransitions(order: CreationFigures, summary: CreationSummary): CreationTransition[] {
  switch (order.status) {
    case 'ADVANCE_RECEIVED':
      return [{ to: 'IN_PRODUCTION', label: 'Lancer la confection', blocked: [] }];
    case 'IN_PRODUCTION':
      return [{ to: 'VIDEO_SENT', label: 'Vidéo de la tenue envoyée', blocked: [] }];
    case 'BALANCE_RECEIVED':
      return [{ to: 'DELIVERED', label: 'Marquer livrée ou expédiée', blocked: summary.fullyPaid ? [] : [`Il reste ${fcfa(summary.outstanding)} à recevoir avant la livraison.`] }];
    case 'DELIVERED':
      return [{ to: 'CLOSED', label: 'Clôturer', blocked: [] }];
    default:
      return [];
  }
}

export const canCancelCreation = (status: CreationStatusValue): boolean => status !== 'CLOSED' && status !== 'CANCELLED' && status !== 'DELIVERED';

/** Statut atteint automatiquement à la réception d'un paiement, ou null si le statut ne change pas. */
export function statusAfterPayment(order: CreationFigures, summary: CreationSummary): CreationStatusValue | null {
  if (order.status === 'REQUESTED' && summary.advancePaid) return 'ADVANCE_RECEIVED';
  if (order.status === 'VIDEO_SENT' && summary.fullyPaid) return 'BALANCE_RECEIVED';
  return null;
}

/** Une avance annulée (saisie par erreur) ramène la commande à « Demandée » tant que la confection n'a pas commencé. */
export function statusAfterVoid(order: CreationFigures, summary: CreationSummary): CreationStatusValue | null {
  if (order.status === 'ADVANCE_RECEIVED' && !summary.advancePaid) return 'REQUESTED';
  if (order.status === 'BALANCE_RECEIVED' && !summary.fullyPaid) return 'VIDEO_SENT';
  return null;
}

export const METHOD_FALLBACK: RentalPaymentMethodValue = 'OTHER';
