import type { Prisma } from '@prisma/client';
import { RESERVATION_REFERENCE_PATTERN, INACTIVE_RESERVATION_STATUSES } from '@/lib/constants/reservation';
import { ONLINE_ATTEMPT_PREPARING_SECONDS, ONLINE_ATTEMPT_TTL_MINUTES, ONLINE_PROVIDER, SASPAY_EVENTS } from '@/lib/constants/saspay';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { getServerEnv } from '@/lib/env';
import { formatFcfa } from '@/lib/money';
import { extractHints, onlineDownPaymentOffer, parseProviderAmount, paymentReviewReason, pickAttemptByPaidAmount, toDecimalAmount, type OnlinePaymentState, type WebhookHints } from '@/lib/rental/online-payment';
import { sellerRecipient } from '@/lib/rental/reservation-emails';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { createCheckoutSession, getSaspayConfig, SaspayError, verifyPayment, type SaspayConfig, type VerifiedPayment } from '@/server/integrations/saspay';
import { logError, logInfo } from '@/server/logger';
import { sendReservationEmailsNow } from '@/server/services/notifications.service';
import { recordAudit } from '@/server/services/rental-audit';
import { queueReservationEmails } from '@/server/services/reservation-email-queue';
import { findReservationForPayment, recordOnlineDownPaymentTx, type PaymentSnapshot } from '@/server/services/reservations-admin.service';

// Paiement en ligne de l'ACOMPTE (SasPay), repris de Meëra et adapté aux réservations. Principe : la réservation enregistrée fait foi pour le
// MONTANT ; le prestataire fait foi pour le PAIEMENT, et seulement après vérification (`GET /payments/{id}/verify/`). Une redirection de retour
// ne prouve rien : rien n'est enregistré ni annoncé « reçu » avant que le webhook signé, puis la vérification, aient confirmé un paiement
// `SUCCESS` du bon montant, en FCFA, rattaché à une de NOS tentatives. Tout le reste (montant différent, demande expirée ou annulée, doublon…)
// est mis « à vérifier » : l'argent n'est jamais enregistré au hasard et Leno'o le voit sur la fiche de la réservation.
// La caution ne passe JAMAIS par ici (en main propre, décision du 7 déc. 2026).

const TX_OPTIONS = { maxWait: 5_000, timeout: 15_000 } as const;

const unavailable = () => new HttpError(503, 'SERVICE_UNAVAILABLE', 'Le paiement en ligne n’est pas disponible pour le moment. Leno’o vous indiquera comment régler sur WhatsApp.');
const notFound = () => new HttpError(404, 'NOT_FOUND', 'Cette réservation est introuvable.');

const offerOf = (snapshot: PaymentSnapshot, now: Date) =>
  onlineDownPaymentOffer({ status: snapshot.status, holdUntil: snapshot.holdUntil, now, downPaymentOutstanding: snapshot.downPaymentOutstanding });

// ---------------------------------------------------------------------------
// État affiché sur la page de confirmation
// ---------------------------------------------------------------------------

export async function getOnlinePaymentState(reference: string, now: Date = new Date()): Promise<OnlinePaymentState> {
  if (!RESERVATION_REFERENCE_PATTERN.test(reference)) throw notFound();
  const snapshot = await findReservationForPayment(reference);
  if (!snapshot) throw notFound();

  const received = snapshot.onlineReceived > 0 ? { amount: snapshot.onlineReceived } : null;
  const confirmed = snapshot.status !== 'REQUESTED' && !INACTIVE_RESERVATION_STATUSES.includes(snapshot.status);
  if (!getSaspayConfig()) return { enabled: false, offer: null, received, confirmed };

  const offer = offerOf(snapshot, now);
  return { enabled: true, offer: offer ? { amount: offer.amount } : null, received, confirmed };
}

// ---------------------------------------------------------------------------
// Démarrer un paiement : ouvrir (ou réutiliser) une session de paiement hébergée
// ---------------------------------------------------------------------------

export interface StartedPayment {
  checkoutUrl: string;
  amount: number;
}

const siteUrl = (): string | null => getServerEnv().NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') ?? null;

/**
 * Réserve la tentative de paiement : sous verrou (un clic ou deux onglets ne créent pas deux sessions), on reprend la session déjà ouverte
 * pour le même montant, sinon on en prépare une nouvelle. Le montant est figé ici, calculé par le serveur.
 */
async function reserveAttempt(reservationId: string, amount: number, now: Date) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${reservationId}))`;
    const open = await tx.reservationPaymentAttempt.findFirst({
      where: { reservationId, status: 'PENDING', amount, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, checkoutUrl: true, createdAt: true },
    });
    if (open) return { ...open, reused: true };
    const created = await tx.reservationPaymentAttempt.create({
      data: { reservationId, provider: ONLINE_PROVIDER, amount, expiresAt: new Date(now.getTime() + ONLINE_ATTEMPT_TTL_MINUTES * 60_000) },
      select: { id: true, checkoutUrl: true, createdAt: true },
    });
    return { ...created, reused: false };
  }, TX_OPTIONS);
}

export async function startOnlinePayment(reference: string, now: Date = new Date()): Promise<StartedPayment> {
  const config = getSaspayConfig();
  if (!config) throw unavailable();
  if (!RESERVATION_REFERENCE_PATTERN.test(reference)) throw notFound();

  const [snapshot, settings] = await Promise.all([
    findReservationForPayment(reference),
    prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true, notificationEmail: true, contactEmail: true } }),
  ]);
  if (!snapshot) throw notFound();

  const offer = offerOf(snapshot, now);
  if (!offer) throw new HttpError(409, 'CONFLICT', 'Aucun paiement en ligne n’est attendu pour cette réservation.');

  const attempt = await reserveAttempt(snapshot.id, offer.amount, now);
  if (attempt.checkoutUrl) return { checkoutUrl: attempt.checkoutUrl, amount: offer.amount };
  if (attempt.reused && now.getTime() - attempt.createdAt.getTime() < ONLINE_ATTEMPT_PREPARING_SECONDS * 1000) {
    throw new HttpError(409, 'CONFLICT', 'Votre paiement est en cours de préparation. Réessayez dans un instant.', { retryable: true });
  }

  const site = siteUrl();
  // SasPay exige un e-mail client : à défaut, celui de la boutique (la cliente « WhatsApp » n'en laisse pas toujours, l'e-mail est facultatif).
  const customerEmail = snapshot.customer.email ?? settings?.contactEmail ?? settings?.notificationEmail;
  if (!customerEmail) {
    logError('online_payment.no_customer_email', { reference });
    throw unavailable();
  }
  try {
    const session = await createCheckoutSession(config, {
      amount: toDecimalAmount(offer.amount),
      description: `Acompte ${snapshot.reference}${settings?.storeName ? ` — ${settings.storeName}` : ''}`,
      customerEmail,
      customerName: snapshot.customer.fullName,
      customerPhone: snapshot.customer.phone,
      returnUrl: site ? `${site}/reservation/confirmation?ref=${encodeURIComponent(snapshot.reference)}&paiement=retour` : undefined,
      metadata: { reservation_reference: snapshot.reference, attempt_id: attempt.id },
    });
    await prisma.reservationPaymentAttempt.update({ where: { id: attempt.id }, data: { sessionId: session.id, checkoutUrl: session.checkoutUrl }, select: { id: true } });
    return { checkoutUrl: session.checkoutUrl, amount: offer.amount };
  } catch (error) {
    // Ni la clé ni le corps envoyé ne sont journalisés : seulement le code HTTP et le code d'erreur du prestataire.
    logError('online_payment.session_failed', { reference, status: error instanceof SaspayError ? error.status : null, code: error instanceof SaspayError ? error.code : null }, error instanceof SaspayError ? undefined : error);
    throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Le paiement en ligne est momentanément indisponible. Réessayez dans quelques minutes, ou réglez selon les indications de Leno’o.', { retryable: true });
  }
}

// ---------------------------------------------------------------------------
// Événements du prestataire (webhook déjà authentifié par sa signature)
// ---------------------------------------------------------------------------

export type WebhookOutcome = 'ignored' | 'unmatched' | 'pending' | 'failed' | 'credited' | 'duplicate' | 'review';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const keysOf = (value: unknown): string[] => (isRecord(value) ? Object.keys(value).slice(0, 30) : []);

const ATTEMPT_SELECT = { id: true, reservationId: true, amount: true, status: true, reservation: { select: { reference: true } } } satisfies Prisma.ReservationPaymentAttemptSelect;
type AttemptRow = Prisma.ReservationPaymentAttemptGetPayload<{ select: typeof ATTEMPT_SELECT }>;

/**
 * Retrouve NOTRE tentative à partir de ce que dit l'événement : d'abord l'identifiant qu'on a glissé dans `metadata`, puis la session, puis
 * la référence de réservation. `pick` départage plusieurs tentatives ouvertes d'une même réservation (montants différents).
 */
async function findAttempt(hints: WebhookHints, pick?: (candidates: AttemptRow[]) => AttemptRow | undefined): Promise<AttemptRow | null> {
  if (hints.attemptIds.length > 0) {
    const found = await prisma.reservationPaymentAttempt.findFirst({ where: { id: { in: hints.attemptIds } }, select: ATTEMPT_SELECT });
    if (found) return found;
  }
  if (hints.sessionIds.length > 0) {
    const found = await prisma.reservationPaymentAttempt.findFirst({ where: { sessionId: { in: hints.sessionIds } }, select: ATTEMPT_SELECT });
    if (found) return found;
  }
  if (hints.references.length > 0) {
    const candidates = await prisma.reservationPaymentAttempt.findMany({
      where: { reservation: { reference: { in: hints.references } }, status: { in: ['PENDING', 'FAILED'] } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: ATTEMPT_SELECT,
    });
    return (pick ? pick(candidates) : undefined) ?? candidates[0] ?? null;
  }
  return null;
}

export async function handleSaspayEvent(input: { event: string; data: unknown }, config: SaspayConfig | null = getSaspayConfig()): Promise<WebhookOutcome> {
  if (!config) throw unavailable();
  if (input.event === SASPAY_EVENTS.test) return 'ignored';
  if (input.event === SASPAY_EVENTS.failed) return markFailed(extractHints(input.data));
  if (input.event !== SASPAY_EVENTS.success) return 'ignored'; // règlements, transferts… : accusés de réception, sans rien faire
  return settleSuccess(input.data, config);
}

async function markFailed(hints: WebhookHints): Promise<WebhookOutcome> {
  const attempt = await findAttempt(hints);
  if (!attempt) return 'unmatched';
  await prisma.reservationPaymentAttempt.updateMany({ where: { id: attempt.id, status: 'PENDING' }, data: { status: 'FAILED' } });
  return 'failed';
}

async function settleSuccess(data: unknown, config: SaspayConfig): Promise<WebhookOutcome> {
  const hints = extractHints(data);
  const paymentId = hints.paymentId;
  if (!paymentId) {
    logInfo('saspay.webhook.unmatched', { reason: 'no_payment_id', keys: keysOf(data) });
    return 'unmatched';
  }

  // Déjà traité (rejeu du même événement) : rien à refaire.
  const [knownAttempt, knownPayment] = await Promise.all([
    prisma.reservationPaymentAttempt.findUnique({ where: { providerPaymentId: paymentId }, select: { status: true } }),
    prisma.reservationPayment.findFirst({ where: { providerRef: paymentId }, select: { id: true } }),
  ]);
  if (knownPayment || (knownAttempt && (knownAttempt.status === 'SUCCEEDED' || knownAttempt.status === 'REVIEW'))) return 'duplicate';

  // Jamais sur la seule foi du webhook : on redemande le statut réel. Une panne ici LÈVE (la route répond 5xx, le prestataire réessaiera).
  let verified: VerifiedPayment;
  try {
    verified = await verifyPayment(config, paymentId);
  } catch (error) {
    // Identifiant inconnu ou refusé (404, 400, 422) : ce n'est pas une transaction qu'on peut vérifier, la renvoyer ne changerait rien.
    if (error instanceof SaspayError && (error.status === 400 || error.status === 404 || error.status === 422)) {
      logInfo('saspay.webhook.unverifiable', { status: error.status, code: error.code, keys: keysOf(data) });
      return 'unmatched';
    }
    throw error; // panne passagère, clé refusée, limite de débit… : la route répond 5xx, le prestataire réessaiera
  }
  if (verified.status === 'FAILED') return markFailed(extractHints(data, verified.raw));
  if (verified.status !== 'SUCCESS') {
    logInfo('saspay.webhook.not_final', { status: verified.status });
    return 'pending';
  }

  const merged = extractHints(data, verified.raw);
  const attempt = await findAttempt(merged, (candidates) => pickAttemptByPaidAmount(candidates, verified, config.feeMode));
  if (!attempt) {
    // Normal pour un paiement qui ne vient pas d'une réservation du site. Les NOMS des champs reçus sont journalisés (jamais leurs valeurs) :
    // ils servent à calibrer le rattachement au premier essai en sandbox.
    logInfo('saspay.webhook.unmatched', { reason: 'no_attempt', keys: keysOf(data), verifyKeys: keysOf(verified.raw) });
    return 'unmatched';
  }
  return creditAttempt({ attempt, paymentId, verified, config });
}

// ---------------------------------------------------------------------------
// Enregistrement du paiement vérifié
// ---------------------------------------------------------------------------

const isUniqueViolation = (error: unknown): boolean => typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';

async function creditAttempt(input: { attempt: AttemptRow; paymentId: string; verified: VerifiedPayment; config: SaspayConfig }): Promise<WebhookOutcome> {
  try {
    return await creditOnce(input);
  } catch (error) {
    if (isUniqueViolation(error)) return 'duplicate'; // deux webhooks simultanés pour la même transaction : l'autre a gagné
    throw error;
  }
}

async function creditOnce(input: { attempt: AttemptRow; paymentId: string; verified: VerifiedPayment; config: SaspayConfig }): Promise<WebhookOutcome> {
  const { attempt, paymentId, verified, config } = input;
  const reference = attempt.reservation.reference;
  const outcome = await prisma.$transaction(async (tx): Promise<WebhookOutcome> => {
    const fresh = await tx.reservationPaymentAttempt.findUnique({ where: { id: attempt.id }, select: { status: true, providerPaymentId: true } });
    if (fresh?.providerPaymentId === paymentId && (fresh.status === 'SUCCEEDED' || fresh.status === 'REVIEW')) return 'duplicate';

    // Cette tentative a DÉJÀ été réglée par une autre transaction (la cliente a payé deux fois) : ce second paiement n'est jamais enregistré
    // tout seul. Il garde sa propre ligne « à vérifier » (la tentative d'origine est prise) pour que Leno'o soit alertée.
    const settledByAnother = fresh !== null && (fresh.status === 'SUCCEEDED' || fresh.status === 'REVIEW');
    let reason: string | null = settledByAnother
      ? 'Un autre paiement en ligne a déjà été traité pour cette réservation : celui-ci est un doublon, à rembourser depuis SasPay.'
      : paymentReviewReason({ expected: attempt.amount, feeMode: config.feeMode, currency: verified.currency, amount: verified.amount, netAmount: verified.netAmount });

    if (reason === null) {
      const net = parseProviderAmount(verified.netAmount);
      const note = `SasPay${net !== null && net !== attempt.amount ? ` · net reçu ${formatFcfa(net)}` : ''}`;
      // Même porte que la saisie de Leno'o : verrou, vérifications du registre, confirmation automatique. Un refus n'écrit rien.
      const recorded = await recordOnlineDownPaymentTx(tx, { reservationId: attempt.reservationId, amount: attempt.amount, providerRef: paymentId, note, now: new Date() });
      if (!recorded.ok) reason = recorded.reason;
    }

    if (reason !== null) {
      const reviewed = settledByAnother
        ? await tx.reservationPaymentAttempt.create({
            data: { reservationId: attempt.reservationId, provider: ONLINE_PROVIDER, amount: attempt.amount, status: 'REVIEW', providerPaymentId: paymentId, reviewReason: reason, expiresAt: new Date() },
            select: { id: true },
          })
        : await tx.reservationPaymentAttempt.update({ where: { id: attempt.id }, data: { status: 'REVIEW', providerPaymentId: paymentId, reviewReason: reason }, select: { id: true } });
      await recordAudit(tx, 'reservation.online-payment.review', null, { reference, reason, providerRef: paymentId, amount: attempt.amount });
      // Lot C (point 13 du plan) : alerte « paiement à vérifier » à Leno'o, en plus du bandeau de la fiche.
      const settings = await tx.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { notificationEmail: true } });
      await queueReservationEmails(
        tx,
        [{ type: 'RESERVATION_PAYMENT_REVIEW_SELLER', reservationId: attempt.reservationId, reference, toEmail: sellerRecipient(settings?.notificationEmail), discriminator: reviewed.id }],
        new Date(),
      );
      return 'review';
    }

    await tx.reservationPaymentAttempt.update({ where: { id: attempt.id }, data: { status: 'SUCCEEDED', providerPaymentId: paymentId }, select: { id: true } });
    return 'credited';
  }, TX_OPTIONS);

  if (outcome === 'review') logError('online_payment.review', { reference, providerRef: paymentId });
  // Lot C : alerte à Leno'o (acompte reçu ou à vérifier) et confirmation à la cliente, tout de suite ; ne lève jamais.
  if (outcome === 'credited' || outcome === 'review') await sendReservationEmailsNow(reference);
  return outcome;
}

// ---------------------------------------------------------------------------
// Paiements « à vérifier » : affichés sur la fiche de la réservation (back-office)
// ---------------------------------------------------------------------------

export interface PaymentReview {
  id: string;
  amount: number;
  reason: string;
  providerPaymentId: string | null;
  createdAt: Date;
}

export async function listOnlinePaymentReviews(reservationId: string): Promise<PaymentReview[]> {
  const rows = await prisma.reservationPaymentAttempt.findMany({
    where: { reservationId, status: 'REVIEW' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, amount: true, reviewReason: true, providerPaymentId: true, createdAt: true },
  });
  return rows.map((row) => ({ id: row.id, amount: row.amount, reason: row.reviewReason ?? 'Paiement à vérifier.', providerPaymentId: row.providerPaymentId, createdAt: row.createdAt }));
}
