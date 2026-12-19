import type { EmailType, Prisma } from '@prisma/client';
import { formatAbidjanDateTime, sourceLabel } from '@/lib/analytics/classify';
import { FEEDBACK_ADMIN_PATH, FEEDBACK_LOW_RATING_MAX, FEEDBACK_TOPIC_LABELS, feedbackIdFromDedupeKey } from '@/lib/constants/feedback';
import { messageIdFromDedupeKey } from '@/lib/constants/messages';
import { MONITORING_PATH } from '@/lib/constants/service-limits';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { formatUsage } from '@/lib/monitoring/format';
import { displayPercent, parseAlertDedupeKey, usagePercent } from '@/lib/monitoring/levels';
import { limitFor, metricDefinition, SERVICE_SHORT_LABELS } from '@/lib/monitoring/metrics';
import { isReservationEmailType } from '@/lib/rental/reservation-emails';
import { tryNormalizeSiteUrl } from '@/lib/shop/seo';
import { prisma } from '@/server/db';
import type { ContactTopic, ReplyChannel } from '@/lib/constants/contact';
import { createResendTransport, getEmailConfig, EmailSendError, scrubError, type EmailConfig, type EmailTransport, type OutgoingEmail } from '@/server/integrations/resend';
import { renderReceiptPdf } from '@/server/integrations/pdf';
import { logError, logInfo } from '@/server/logger';
import { buildCustomerReceivedEmail, buildSellerNewOrderEmail, buildStatusChangedEmail, type EmailContent } from '@/server/services/email-templates';
import { sessionIdFromDedupeKey } from '@/server/services/analytics.service';
import { buildContactEmail } from '@/server/services/contact-email';
import { buildFeedbackAlertEmail } from '@/server/services/feedback-email';
import { buildMonitorAlertEmail } from '@/server/services/monitor-alert-email';
import { loadOrderDocument } from '@/server/services/receipt-pdf.service';
import { parseReceiptData } from '@/server/services/receipt.service';
import { composeReservationEmail, ReservationEmailSkipped } from '@/server/services/reservation-emails.service';
import { buildNewVisitorEmail } from '@/server/services/visitor-email';

// Envoi des emails par « boîte d'envoi » (RM-34, RM-35). Une commande ne dépend JAMAIS d'un email : la ligne
// `EmailNotification` naît dans la transaction de la commande, l'envoi se fait après (tentative immédiate), et le cron
// reprend ce qui a échoué. Chaque ligne est « réservée » par une mise à jour conditionnelle : deux exécutions
// simultanées (tentative immédiate + cron) ne peuvent pas envoyer deux fois le même email.

export const EMAIL_MAX_ATTEMPTS = 6;
/** Délai avant la tentative n+1 après l'échec de la tentative n. Après la 6e tentative : abandon (statut FAILED). */
export const EMAIL_RETRY_DELAYS_MINUTES: readonly [number, ...number[]] = [1, 5, 15, 60, 180];
/** Une ligne « en cours » dont l'exécution a été interrompue redevient disponible après ce délai. */
export const EMAIL_LEASE_MINUTES = 10;

const CRON_LIMIT = 20;
const CRON_TIME_BUDGET_MS = 25_000;
const CRON_TIMEOUT_MS = 10_000;
/** Tentative immédiate, pendant la requête du client : courte, pour ne jamais le faire attendre longtemps. */
const IMMEDIATE_LIMIT = 5;
const IMMEDIATE_CONCURRENCY = 2;
const IMMEDIATE_TIMEOUT_MS = 4_000;
const IMMEDIATE_TIME_BUDGET_MS = 6_000;
const MAX_STORED_ERROR_LENGTH = 500;

/** Délai avant la tentative suivante, selon le numéro de la tentative qui vient d'échouer (1 = la première). */
export function retryDelayMinutes(failedAttempt: number): number {
  const index = Math.min(Math.max(failedAttempt, 1), EMAIL_RETRY_DELAYS_MINUTES.length) - 1;
  return EMAIL_RETRY_DELAYS_MINUTES[index] ?? EMAIL_RETRY_DELAYS_MINUTES[0];
}

export interface OutboxOptions {
  limit?: number;
  timeBudgetMs?: number;
  timeoutMs?: number;
  concurrency?: number;
  /** Se limiter aux emails d'une commande (tentative immédiate). */
  orderReference?: string;
  /** Se limiter aux e-mails d'une réservation `LOC-` (tentative immédiate, lot C). */
  reservationReference?: string;
  /** Se limiter à une ligne précise (alerte « Nouvelle visite » : tentative immédiate). */
  dedupeKey?: string;
  now?: () => Date;
  transport?: EmailTransport;
}

export interface OutboxSummary {
  /** false : RESEND_API_KEY ou EMAIL_FROM manquant ; rien n'a été touché, les emails attendent. */
  configured: boolean;
  claimed: number;
  sent: number;
  retrying: number;
  failed: number;
  skipped: number;
}

const emptySummary = (): OutboxSummary => ({ configured: false, claimed: 0, sent: 0, retrying: 0, failed: 0, skipped: 0 });

const DUE_SELECT = { id: true, type: true, toEmail: true, dedupeKey: true, status: true, attempts: true, nextAttemptAt: true, orderId: true, reservationId: true } satisfies Prisma.EmailNotificationSelect;
type DueRow = Prisma.EmailNotificationGetPayload<{ select: typeof DUE_SELECT }>;

/** Erreur définitive : réessayer ne servirait à rien. */
class PermanentEmailError extends Error {}

interface ComposedEmail extends EmailContent {
  replyTo?: string;
  attachments?: OutgoingEmail['attachments'];
}

/** Page Infrastructure du back-office, pour le lien de l'alerte de surveillance ; null sans NEXT_PUBLIC_SITE_URL (pas de lien). */
function adminInfrastructureUrl(): string | null {
  // Lecture directe : le lien ne doit pas dépendre de la validité des AUTRES variables d'environnement (comme `getEmailConfig`).
  const site = tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!site) return null;
  try {
    return new URL(MONITORING_PATH, site).toString();
  } catch {
    return null;
  }
}

/** Fiche d'un message dans le back-office, pour le bouton de l'alerte ; null sans NEXT_PUBLIC_SITE_URL (pas de bouton). */
function adminMessageUrl(messageId: string): string | null {
  const site = tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!site) return null;
  try {
    return new URL(`/admin/messages/${messageId}`, site).toString();
  } catch {
    return null;
  }
}

/** Écran des retours dans le back-office, pour le bouton de l'alerte ; null sans NEXT_PUBLIC_SITE_URL (pas de bouton). */
function adminFeedbackUrl(): string | null {
  const site = tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!site) return null;
  try {
    return new URL(FEEDBACK_ADMIN_PATH, site).toString();
  } catch {
    return null;
  }
}

/** Construit l'email d'une ligne. Le reçu PDF n'est joint qu'à l'alerte de la vendeuse. */
async function composeEmail(row: DueRow, now: Date): Promise<ComposedEmail> {
  if (isReservationEmailType(row.type)) {
    // Location (lot C) : composé à partir de l'état ACTUEL de la réservation. Plus d'actualité ou fiche anonymisée : abandon sans nouvel essai.
    try {
      return await composeReservationEmail(row, now);
    } catch (error) {
      if (error instanceof ReservationEmailSkipped) throw new PermanentEmailError(error.message);
      throw error;
    }
  }
  if (row.type === 'NEW_VISITOR') {
    // La visite est retrouvée par la clé de déduplication (`NEW_VISITOR:<id de visite>`). Visite déjà purgée ou effacée
    // (refus du visiteur entre-temps) : rien à envoyer, et réessayer ne servirait à rien.
    const sessionId = sessionIdFromDedupeKey(row.dedupeKey);
    const [settings, session] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true } }),
      sessionId
        ? prisma.visitorSession.findUnique({ where: { id: sessionId }, select: { country: true, region: true, city: true, source: true, landingPath: true, device: true, browser: true, firstSeenAt: true } })
        : Promise.resolve(null),
    ]);
    if (!session) throw new PermanentEmailError('Visite introuvable (effacée ou purgée).');
    return buildNewVisitorEmail({
      storeName: settings?.storeName ?? 'Crochet Fantaisie',
      sourceLabel: sourceLabel(session.source),
      landingPath: session.landingPath,
      country: session.country,
      region: session.region,
      city: session.city,
      device: session.device,
      browser: session.browser,
      arrivedAt: formatAbidjanDateTime(session.firstSeenAt),
    });
  }
  if (row.type === 'CONTACT_MESSAGE_SELLER') {
    // Le message est retrouvé par la clé de déduplication (`message:<id>`). Message effacé ou coordonnées déjà purgées : rien à envoyer, et
    // réessayer ne servirait à rien.
    const messageId = messageIdFromDedupeKey(row.dedupeKey);
    const [settings, message] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true } }),
      messageId ? prisma.contactMessage.findUnique({ where: { id: messageId } }) : Promise.resolve(null),
    ]);
    if (!message) throw new PermanentEmailError('Message introuvable (effacé).');
    if (message.contactPurgedAt) throw new PermanentEmailError('Coordonnées du message déjà effacées.');
    const email = buildContactEmail(
      {
        topic: message.topic as ContactTopic,
        name: message.name,
        replyChannel: message.replyChannel as ReplyChannel,
        phoneE164: message.phoneE164 ?? undefined,
        email: message.email ?? undefined,
        orderReference: message.orderReference ?? undefined,
        message: message.message,
        idempotencyKey: message.idempotencyKey,
      },
      settings?.storeName ?? 'Crochet Fantaisie',
      { source: message.source, pagePath: message.pagePath, adminUrl: adminMessageUrl(message.id), receivedAt: message.createdAt },
    );
    return { ...email, ...(message.replyChannel === 'EMAIL' && message.email ? { replyTo: message.email } : {}) };
  }
  if (row.type === 'FEEDBACK_ALERT_SELLER') {
    // Le retour est retrouvé par la clé de déduplication (`feedback:<id>`). Retour supprimé entre-temps : plus rien à annoncer, pas de nouvel essai.
    const feedbackId = feedbackIdFromDedupeKey(row.dedupeKey);
    if (!feedbackId) throw new PermanentEmailError('Alerte de retour illisible.');
    const [settings, feedback] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true } }),
      prisma.feedback.findUnique({ where: { id: feedbackId }, select: { siteRating: true, serviceRating: true, topics: true, message: true, reservationId: true, wantsReply: true, createdAt: true } }),
    ]);
    if (!feedback) throw new PermanentEmailError('Retour supprimé : alerte abandonnée.');
    const low = feedback.siteRating <= FEEDBACK_LOW_RATING_MAX || (feedback.serviceRating !== null && feedback.serviceRating <= FEEDBACK_LOW_RATING_MAX);
    return buildFeedbackAlertEmail({
      storeName: settings?.storeName ?? 'Crochet Fantaisie',
      siteRating: feedback.siteRating,
      serviceRating: feedback.serviceRating,
      topicLabels: feedback.topics.map((topic) => FEEDBACK_TOPIC_LABELS[topic]),
      message: feedback.message,
      verified: feedback.reservationId !== null,
      wantsReply: feedback.wantsReply,
      low,
      receivedAt: formatAbidjanDateTime(feedback.createdAt),
      adminUrl: adminFeedbackUrl(),
    });
  }
  if (row.type === 'MONITOR_ALERT') {
    // Le service, la mesure et le niveau sont dans la clé de déduplication (`monitor:SERVICE:MESURE:NIVEAU:AAAA-MM`) ; les chiffres
    // sont ceux du dernier relevé. Relevé déjà purgé ou clé illisible : rien à envoyer, et réessayer ne servirait à rien.
    const key = parseAlertDedupeKey(row.dedupeKey);
    if (!key) throw new PermanentEmailError('Alerte de surveillance illisible.');
    const [settings, snapshot] = await Promise.all([
      prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true } }),
      prisma.serviceUsageSnapshot.findFirst({ where: { service: key.service, metric: key.metric }, orderBy: { takenAt: 'desc' }, select: { used: true, limit: true, unit: true, takenAt: true } }),
    ]);
    const definition = metricDefinition(key.service, key.metric);
    if (!snapshot || !definition) throw new PermanentEmailError('Relevé de consommation introuvable (purgé).');
    const limit = snapshot.limit ?? limitFor(key.service, key.metric);
    return buildMonitorAlertEmail({
      storeName: settings?.storeName ?? 'Crochet Fantaisie',
      serviceLabel: SERVICE_SHORT_LABELS[key.service],
      metricLabel: definition.label,
      level: key.level,
      usedLabel: formatUsage(snapshot.used, definition.unit),
      limitLabel: limit === null ? '—' : formatUsage(limit, definition.unit),
      percent: displayPercent(usagePercent(snapshot.used, limit) ?? 0),
      measuredAt: formatAbidjanDateTime(snapshot.takenAt),
      adminUrl: adminInfrastructureUrl(),
    });
  }
  if (!row.orderId) throw new PermanentEmailError('Email sans commande associée.');
  const order = await loadOrderDocument({ id: row.orderId });
  if (!order?.receipt) throw new PermanentEmailError('Commande ou reçu introuvable.');

  let receipt;
  try {
    receipt = parseReceiptData(order.receipt.data);
  } catch {
    throw new PermanentEmailError('Les données figées du reçu sont illisibles.');
  }
  const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true, contactEmail: true } });
  const storeName = settings?.storeName ?? receipt.shop.name;

  const type: EmailType = row.type;
  switch (type) {
    case 'NEW_ORDER_SELLER': {
      const pdf = await renderReceiptPdf({ number: order.receipt.number, reference: order.reference, receipt, payments: order.payments });
      return {
        ...buildSellerNewOrderEmail({ reference: order.reference, receipt, customerNote: order.customerNote, storeName }),
        ...(receipt.customer.email ? { replyTo: receipt.customer.email } : {}),
        attachments: [{ filename: `${order.receipt.number}.pdf`, content: Buffer.from(pdf).toString('base64') }],
      };
    }
    case 'ORDER_RECEIVED_CUSTOMER':
      return { ...buildCustomerReceivedEmail({ reference: order.reference, receipt, storeName }), ...(settings?.contactEmail ? { replyTo: settings.contactEmail } : {}) };
    case 'STATUS_CHANGED_CUSTOMER':
      return { ...buildStatusChangedEmail({ reference: order.reference, receipt, storeName, deliveryStatus: order.deliveryStatus }), ...(settings?.contactEmail ? { replyTo: settings.contactEmail } : {}) };
  }
}

function describeFailure(error: unknown): { message: string; retryable: boolean; status: number | null } {
  if (error instanceof EmailSendError) return { message: error.message, retryable: error.retryable, status: error.status };
  if (error instanceof PermanentEmailError) return { message: error.message, retryable: false, status: null };
  return { message: scrubError(error instanceof Error ? error.message : String(error)), retryable: true, status: null };
}

interface RowContext {
  config: EmailConfig;
  transport: EmailTransport;
  clock: () => Date;
  timeoutMs: number;
}

async function settle(id: string, data: Prisma.EmailNotificationUpdateManyMutationInput): Promise<void> {
  // Seulement si la ligne est toujours « en cours » : un renvoi manuel entre-temps ne doit pas être écrasé.
  await prisma.emailNotification.updateMany({ where: { id, status: 'PROCESSING' }, data });
}

async function processRow(row: DueRow, context: RowContext): Promise<'sent' | 'retrying' | 'failed' | 'skipped'> {
  const now = context.clock();
  // Réservation atomique : réussit pour UNE seule exécution (les valeurs lues doivent être encore celles de la base).
  const claim = await prisma.emailNotification.updateMany({
    where: { id: row.id, status: row.status, nextAttemptAt: row.nextAttemptAt },
    data: { status: 'PROCESSING', attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + EMAIL_LEASE_MINUTES * 60_000) },
  });
  if (claim.count !== 1) return 'skipped';

  const attempt = row.attempts + 1;
  try {
    const email = await composeEmail(row, now);
    // Une clé par tentative : une réponse d'échec mise en cache par le prestataire ne doit pas bloquer la suivante.
    const sent = await context.transport.send(
      { ...email, from: context.config.from, to: row.toEmail, idempotencyKey: `${row.dedupeKey}:a${attempt}` },
      { timeoutMs: context.timeoutMs },
    );
    await settle(row.id, { status: 'SENT', sentAt: context.clock(), providerMessageId: sent.id, lastError: null });
    logInfo('email.sent', { type: row.type, attempt });
    return 'sent';
  } catch (error) {
    const failure = describeFailure(error);
    const giveUp = !failure.retryable || attempt >= EMAIL_MAX_ATTEMPTS;
    await settle(row.id, {
      status: giveUp ? 'FAILED' : 'PENDING',
      nextAttemptAt: new Date(context.clock().getTime() + (giveUp ? 0 : retryDelayMinutes(attempt)) * 60_000),
      lastError: failure.message.slice(0, MAX_STORED_ERROR_LENGTH),
    });
    // Jamais d'adresse ni de contenu dans le journal : le type, le numéro de tentative et le code HTTP suffisent.
    logError('email.failed', { type: row.type, attempt, status: failure.status, retryable: failure.retryable, abandoned: giveUp });
    return giveUp ? 'failed' : 'retrying';
  }
}

async function runWithConcurrency<T>(items: readonly T[], concurrency: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      await task(item as T);
    }
  });
  await Promise.all(workers);
}

/**
 * Traite les emails en attente dont l'heure est venue : réserve, construit, envoie, puis marque envoyé, à réessayer ou
 * abandonné. Sans clé Resend ni expéditeur valide, ne touche à rien (les emails attendent la configuration).
 */
export async function processOutbox(options: OutboxOptions = {}): Promise<OutboxSummary> {
  const summary = emptySummary();
  const config = getEmailConfig();
  if (!config) {
    logInfo('email.not_configured');
    return summary;
  }
  summary.configured = true;

  const clock = options.now ?? (() => new Date());
  const context: RowContext = {
    config,
    transport: options.transport ?? createResendTransport(config.apiKey),
    clock,
    timeoutMs: options.timeoutMs ?? CRON_TIMEOUT_MS,
  };
  const started = Date.now();
  const budget = options.timeBudgetMs ?? CRON_TIME_BUDGET_MS;

  // « Disponible » = en attente, ou « en cours » mais dont la réservation a expiré (exécution interrompue).
  const due = await prisma.emailNotification.findMany({
    where: {
      status: { in: ['PENDING', 'PROCESSING'] },
      nextAttemptAt: { lte: clock() },
      ...(options.orderReference ? { order: { reference: options.orderReference } } : {}),
      ...(options.reservationReference ? { reservation: { reference: options.reservationReference } } : {}),
      ...(options.dedupeKey ? { dedupeKey: options.dedupeKey } : {}),
    },
    orderBy: { nextAttemptAt: 'asc' },
    take: options.limit ?? CRON_LIMIT,
    select: DUE_SELECT,
  });

  await runWithConcurrency(due, options.concurrency ?? 1, async (row) => {
    if (Date.now() - started > budget) return; // pas de nouvelle ligne : elle sera reprise à la prochaine exécution
    const outcome = await processRow(row, context);
    if (outcome === 'skipped') {
      summary.skipped += 1;
      return;
    }
    summary.claimed += 1;
    if (outcome === 'sent') summary.sent += 1;
    else if (outcome === 'retrying') summary.retrying += 1;
    else summary.failed += 1;
  });

  return summary;
}

/**
 * Tentative immédiate après la création d'une commande (cahier §6.3, point 4). Ne lève JAMAIS : la commande est déjà
 * enregistrée, un échec ici laisse simplement les lignes en attente pour le cron.
 */
export async function sendOrderEmailsNow(reference: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({
      orderReference: reference,
      limit: IMMEDIATE_LIMIT,
      concurrency: IMMEDIATE_CONCURRENCY,
      timeoutMs: IMMEDIATE_TIMEOUT_MS,
      timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS,
    });
  } catch (error) {
    logError('email.immediate_failed', { reference }, error);
    return null;
  }
}

/**
 * Tentative immédiate des e-mails d'une réservation, juste après l'action qui les a mis en file (demande, paiement, changement d'étape).
 * Ne lève JAMAIS : la réservation est déjà enregistrée ; un échec laisse les lignes en attente pour la tâche quotidienne (lot C).
 */
export async function sendReservationEmailsNow(reference: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({
      reservationReference: reference,
      limit: IMMEDIATE_LIMIT,
      concurrency: IMMEDIATE_CONCURRENCY,
      timeoutMs: IMMEDIATE_TIMEOUT_MS,
      timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS,
    });
  } catch (error) {
    logError('email.immediate_failed', { reference }, error);
    return null;
  }
}

/** Tentative immédiate de l'alerte « Nouvelle visite ». Ne lève JAMAIS : sans clé Resend, la ligne attend le cron. */
export async function sendVisitorAlertNow(dedupeKey: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({ dedupeKey, limit: 1, concurrency: 1, timeoutMs: IMMEDIATE_TIMEOUT_MS, timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS });
  } catch (error) {
    logError('email.visitor_alert_failed', {}, error);
    return null;
  }
}

/** Tentative immédiate de l'alerte « Nouvel avis ». Ne lève JAMAIS : sans clé Resend ou en cas de panne, la ligne attend la tâche quotidienne. */
export async function sendFeedbackAlertNow(dedupeKey: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({ dedupeKey, limit: 1, concurrency: 1, timeoutMs: IMMEDIATE_TIMEOUT_MS, timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS });
  } catch (error) {
    logError('email.feedback_alert_failed', {}, error);
    return null;
  }
}

/** Tentative immédiate de l'alerte « Nouveau message ». Ne lève JAMAIS : sans clé Resend ou en cas de panne, la ligne attend la tâche quotidienne. */
export async function sendMessageAlertNow(dedupeKey: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({ dedupeKey, limit: 1, concurrency: 1, timeoutMs: IMMEDIATE_TIMEOUT_MS, timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS });
  } catch (error) {
    logError('email.message_alert_failed', {}, error);
    return null;
  }
}

/** Tentative immédiate d'une alerte de surveillance (bouton « Actualiser »). Ne lève JAMAIS : sans clé Resend, la ligne attend la tâche quotidienne. */
export async function sendMonitorAlertNow(dedupeKey: string): Promise<OutboxSummary | null> {
  try {
    return await processOutbox({ dedupeKey, limit: 1, concurrency: 1, timeoutMs: IMMEDIATE_TIMEOUT_MS, timeBudgetMs: IMMEDIATE_TIME_BUDGET_MS });
  } catch (error) {
    logError('email.monitor_alert_failed', {}, error);
    return null;
  }
}

/** Relance un email abandonné (bouton « Renvoyer » du back-office, étape 10). Vrai si la ligne était bien à l'état FAILED. */
export async function requeueEmail(id: string): Promise<boolean> {
  const result = await prisma.emailNotification.updateMany({
    where: { id, status: 'FAILED' },
    data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date(), lastError: null },
  });
  return result.count === 1;
}
