// Règles du paiement en ligne de l'ACOMPTE d'une réservation : fonctions PURES (sans base ni réseau), partagées par le service et testées seules.
// Le montant demandé en ligne est TOUJOURS recalculé par le serveur à partir de la réservation enregistrée : jamais lu du navigateur.
// Décision de Leno'o du 7 déc. 2026 : en ligne, seulement l'acompte (la caution se remet en main propre, jamais en ligne).
import { ONLINE_CURRENCY, type SaspayFeeMode } from '@/lib/constants/saspay';
import { formatFcfa } from '@/lib/money';
import type { ReservationStatusValue } from '@/lib/rental/desk/labels';

/** Ce que la page de confirmation sait du paiement en ligne (réponse de GET /api/v1/reservations/[reference]/pay). */
export interface OnlinePaymentState {
  /** Le paiement en ligne est configuré et ouvert. */
  enabled: boolean;
  /** Ce qu'on propose de payer maintenant ; null s'il n'y a rien à payer en ligne. */
  offer: { amount: number } | null;
  /** Montant déjà ENREGISTRÉ par paiement en ligne (vérifié) ; null sinon. Jamais déduit d'une simple redirection. */
  received: { amount: number } | null;
  /** La réservation est confirmée (l'acompte est reçu). */
  confirmed: boolean;
}

export interface OnlinePaymentContext {
  status: ReservationStatusValue;
  /** Fin du blocage des dates d'une demande non confirmée (48 h). */
  holdUntil: Date | null;
  now: Date;
  /** Acompte restant à recevoir (FCFA), tel que le registre le calcule. */
  downPaymentOutstanding: number;
}

/** Statuts où un acompte peut encore arriver (le registre refuse le reste : expirée, annulée, terminée). */
const DOWN_PAYMENT_STATUSES: readonly ReservationStatusValue[] = ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'];

/**
 * Ce qu'on propose de payer en ligne MAINTENANT pour cette réservation, ou null s'il n'y a rien à proposer :
 *  - l'acompte restant seulement (jamais le solde, jamais la caution) ;
 *  - une demande dont le blocage des dates est échu n'est plus proposée : ses dates peuvent être reprises par une autre demande.
 * Le registre a le dernier mot : à l'enregistrement, `checkManualPayment` revérifie tout.
 */
export function onlineDownPaymentOffer(context: OnlinePaymentContext): { amount: number } | null {
  if (!DOWN_PAYMENT_STATUSES.includes(context.status)) return null;
  if (context.status === 'REQUESTED' && context.holdUntil !== null && context.holdUntil.getTime() <= context.now.getTime()) return null;
  const amount = context.downPaymentOutstanding;
  if (!Number.isInteger(amount) || amount <= 0) return null;
  return { amount };
}

/** Montant tel que l'attend l'API : chaîne décimale (« 2000.00 »), jamais un nombre à virgule flottante. */
export function toDecimalAmount(amount: number): string {
  if (!Number.isInteger(amount) || amount <= 0) throw new RangeError('Montant invalide : entier positif attendu.');
  return `${amount}.00`;
}

/**
 * Lit un montant renvoyé par l'API (« 2000.00 », « 2000 », 2000) en FCFA entier. Une partie décimale non nulle, un signe, un format
 * inattendu → null : on ne devine pas un montant.
 */
export function parseProviderAmount(value: unknown): number | null {
  const text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : typeof value === 'string' ? value.trim() : '';
  const match = /^(\d{1,12})(?:\.(\d{1,4}))?$/.exec(text);
  if (!match) return null;
  if (match[2] !== undefined && /[1-9]/.test(match[2])) return null;
  return Number(match[1]);
}

export interface PaidAmountCheck {
  /** Montant attendu pour la tentative (FCFA). */
  expected: number;
  feeMode: SaspayFeeMode;
  /** Montant du paiement si l'API le renvoie (champ `amount`) ; absent sinon. */
  amount?: unknown;
  /** Montant net revenu au marchand (champ `net_amount`). */
  netAmount?: unknown;
}

/**
 * Le montant confirmé par le prestataire est-il celui qu'on attendait ?
 *  - `amount` fourni : il doit être exactement le montant attendu, quel que soit le mode des frais ;
 *  - sinon on se fie à `net_amount` : égal au montant attendu si les frais s'AJOUTENT (ADD_ON), compris entre 0 (exclu) et le montant
 *    attendu s'ils sont PRÉLEVÉS (DEDUCTED) puisque les frais exacts ne sont pas connus ici.
 * Rien d'exploitable → faux : on ne crédite jamais « au hasard ».
 */
export function paidAmountAcceptable(check: PaidAmountCheck): boolean {
  if (check.amount !== undefined && check.amount !== null) return parseProviderAmount(check.amount) === check.expected;
  const net = parseProviderAmount(check.netAmount);
  if (net === null || net <= 0) return false;
  return check.feeMode === 'ADD_ON' ? net === check.expected : net <= check.expected;
}

/** Pourquoi cet argent ne peut pas être enregistré tout seul (devise, montant) ; null si tout est en règle. */
export function paymentReviewReason(input: { expected: number; feeMode: SaspayFeeMode; currency: string | null; amount: unknown; netAmount: unknown }): string | null {
  if (input.currency !== ONLINE_CURRENCY) return `Devise reçue : ${input.currency ?? 'inconnue'} (attendu : ${ONLINE_CURRENCY}).`;
  if (!paidAmountAcceptable({ expected: input.expected, feeMode: input.feeMode, amount: input.amount, netAmount: input.netAmount })) {
    return `Le montant confirmé par SasPay ne correspond pas au montant attendu (${formatFcfa(input.expected)}).`;
  }
  return null;
}

/**
 * Parmi plusieurs tentatives d'une même réservation, celle que le paiement vérifié règle : le montant exactement égal d'abord ; sinon
 * (frais prélevés, le net est un peu plus bas) la plus petite dont le montant reste compatible, donc la plus proche, jamais une plus grosse au hasard.
 */
export function pickAttemptByPaidAmount<T extends { amount: number }>(candidates: readonly T[], paid: { amount: unknown; netAmount: unknown }, feeMode: SaspayFeeMode): T | undefined {
  const value = parseProviderAmount(paid.amount) ?? parseProviderAmount(paid.netAmount);
  const exact = candidates.find((attempt) => attempt.amount === value);
  if (exact) return exact;
  return [...candidates].sort((a, b) => a.amount - b.amount).find((attempt) => paidAmountAcceptable({ expected: attempt.amount, feeMode, amount: paid.amount, netAmount: paid.netAmount }));
}

// ---------------------------------------------------------------------------
// Rattacher un événement du prestataire à une tentative
// ---------------------------------------------------------------------------

export interface WebhookHints {
  /** Identifiant de la transaction (celui qu'on vérifie et qui deviendra `providerRef`). */
  paymentId: string | null;
  /** Nos propres identifiants renvoyés dans `metadata` (le plus fiable). */
  attemptIds: string[];
  /** Identifiants de session de paiement vus dans les données. */
  sessionIds: string[];
  /** Références de réservation (LOC-XXXXXXXX) lues dans `metadata` ou dans le libellé. */
  references: string[];
}

const REFERENCE_IN_TEXT = /\bLOC-[0-9A-HJKMNP-TV-Z]{8}\b/g;
const SESSION_KEYS = ['checkout_session', 'checkout_session_id', 'session_id', 'checkout_id', 'checkout'] as const;
const TEXT_KEYS = ['description', 'reference', 'merchant_reference', 'external_reference', 'reservation_reference'] as const;
const MAX_HINT_LENGTH = 120;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const asId = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' && value.length <= MAX_HINT_LENGTH ? value.trim() : null);
const unique = (values: (string | null)[]): string[] => [...new Set(values.filter((value): value is string => value !== null))];

/**
 * Lit, avec indulgence, ce que contiennent les `data` d'un événement ou d'une vérification. La forme exacte de `data` n'est pas
 * garantie par la spécification : on cherche nos identifiants à plusieurs endroits plausibles, et RIEN n'est crédité sans que le
 * montant attendu de la tentative corresponde (voir `paidAmountAcceptable`). Seuls des identifiants courts sont retenus.
 */
export function extractHints(...sources: unknown[]): WebhookHints {
  const attemptIds: (string | null)[] = [];
  const sessionIds: (string | null)[] = [];
  const references: (string | null)[] = [];
  let paymentId: string | null = null;

  for (const source of sources) {
    if (!isRecord(source)) continue;
    paymentId ??= asId(source['payment_id']) ?? asId(source['id']);

    const metadata = source['metadata'];
    if (isRecord(metadata)) {
      attemptIds.push(asId(metadata['attempt_id']));
      references.push(asId(metadata['reservation_reference']));
    }
    for (const key of SESSION_KEYS) {
      const value = source[key];
      sessionIds.push(asId(value));
      if (isRecord(value)) sessionIds.push(asId(value['id']), asId(value['slug']));
    }
    for (const key of TEXT_KEYS) {
      const value = source[key];
      if (typeof value === 'string') for (const found of value.match(REFERENCE_IN_TEXT) ?? []) references.push(found);
    }
  }
  return { paymentId, attemptIds: unique(attemptIds), sessionIds: unique(sessionIds), references: unique(references) };
}
