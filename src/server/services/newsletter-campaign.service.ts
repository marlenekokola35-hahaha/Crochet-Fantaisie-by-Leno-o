import { NEWSLETTER_BATCH_SIZE, NEWSLETTER_MAX_ATTEMPTS, NEWSLETTER_TIME_BUDGET_MS, NEWSLETTER_UNSUBSCRIBE_PAGE } from '@/lib/constants/newsletter';
import type { NewsletterCampaignInput } from '@/lib/validation/newsletter.schema';
import { siteBaseUrl } from '@/lib/shop/seo';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { EmailSendError, createResendTransport, getEmailConfig, scrubError, type EmailTransport } from '@/server/integrations/resend';
import { logError, logInfo } from '@/server/logger';
import { getPublicSettings } from '@/server/services/catalog.queries';
import { buildNewsletterCampaignEmail, listUnsubscribeHeaders } from '@/server/services/newsletter-templates';
import { purgeUnconfirmedSubscribers, retryUnsentConfirmations, unsubscribeUrl } from '@/server/services/newsletter.service';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';

// Campagnes de la newsletter (lot F). Cycle : BROUILLON (modifiable) → ENVOI EN COURS (la liste des destinataires est FIGÉE au lancement : les
// confirmées de ce moment-là) → ENVOYÉE. L'envoi se fait par LOTS : Vercel Hobby n'autorise qu'une tâche planifiée par jour et une fonction ne
// dure qu'un temps limité. Deux chemins poussent les lots : la page d'administration (« pompe » qui rappelle la route tant qu'il reste des envois)
// et la tâche quotidienne (qui termine ce qui reste). Un même e-mail ne part jamais deux fois : une ligne d'envoi par abonnée et par campagne
// (unicité en base), et la clé d'idempotence de Resend si deux lots se chevauchent.

export interface CampaignDeps {
  now?: Date;
  transport?: EmailTransport;
  baseUrl?: string | null;
  storeName?: string;
}

export interface CampaignView {
  id: string;
  subject: string;
  preheader: string | null;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  status: 'DRAFT' | 'SENDING' | 'SENT';
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  pendingCount: number;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}

const CAMPAIGN_SELECT = { id: true, subject: true, preheader: true, body: true, ctaLabel: true, ctaUrl: true, status: true, recipientCount: true, createdAt: true, startedAt: true, finishedAt: true } as const;

async function storeNameOf(deps: CampaignDeps): Promise<string> {
  if (deps.storeName) return deps.storeName;
  try {
    return (await getPublicSettings()).storeName;
  } catch {
    return 'Crochet Fantaisie';
  }
}

function mailSetup(deps: CampaignDeps): { baseUrl: string; from: string; transport: EmailTransport } {
  const baseUrl = deps.baseUrl === undefined ? siteBaseUrl() : deps.baseUrl;
  const config = getEmailConfig();
  if (!baseUrl) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'L’adresse du site n’est pas configurée (NEXT_PUBLIC_SITE_URL) : les liens des e-mails ne peuvent pas être créés.');
  if (!config) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'L’envoi d’e-mails n’est pas configuré (clé Resend et adresse d’expédition).');
  return { baseUrl, from: config.from, transport: deps.transport ?? createResendTransport(config.apiKey) };
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export async function listCampaigns(): Promise<CampaignView[]> {
  const campaigns = await prisma.newsletterCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 50, select: CAMPAIGN_SELECT });
  if (campaigns.length === 0) return [];
  const grouped = await prisma.newsletterDelivery.groupBy({ by: ['campaignId', 'status'], where: { campaignId: { in: campaigns.map((campaign) => campaign.id) } }, _count: { _all: true } });
  const count = (campaignId: string, status: 'PENDING' | 'SENT' | 'FAILED') => grouped.find((row) => row.campaignId === campaignId && row.status === status)?._count._all ?? 0;
  return campaigns.map((campaign) => ({ ...campaign, sentCount: count(campaign.id, 'SENT'), failedCount: count(campaign.id, 'FAILED'), pendingCount: count(campaign.id, 'PENDING') }));
}

// ---------------------------------------------------------------------------
// Brouillons
// ---------------------------------------------------------------------------

export async function createCampaign(input: NewsletterCampaignInput, admin: unknown): Promise<{ id: string }> {
  const createdById = await resolveActor(prisma, admin);
  return prisma.newsletterCampaign.create({ data: { ...input, createdById }, select: { id: true } });
}

async function requireDraft(id: string): Promise<void> {
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id }, select: { status: true } });
  if (!campaign) throw new HttpError(404, 'NOT_FOUND', 'Cette campagne n’existe plus.');
  if (campaign.status !== 'DRAFT') throw new HttpError(409, 'CONFLICT', 'Cette campagne est déjà lancée : elle ne peut plus être modifiée.');
}

export async function updateCampaign(id: string, input: NewsletterCampaignInput): Promise<void> {
  await requireDraft(id);
  await prisma.newsletterCampaign.update({ where: { id }, data: input });
}

export async function deleteCampaign(id: string): Promise<void> {
  await requireDraft(id);
  await prisma.newsletterCampaign.delete({ where: { id } });
}

// ---------------------------------------------------------------------------
// Essai : un exemplaire à l'adresse de Leno'o, avant d'envoyer à toute la liste
// ---------------------------------------------------------------------------

export async function sendCampaignTest(id: string, toEmail: string, deps: CampaignDeps = {}): Promise<void> {
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id }, select: CAMPAIGN_SELECT });
  if (!campaign) throw new HttpError(404, 'NOT_FOUND', 'Cette campagne n’existe plus.');
  const { baseUrl, from, transport } = mailSetup(deps);
  const content = buildNewsletterCampaignEmail({
    storeName: await storeNameOf(deps),
    subject: campaign.subject,
    preheader: campaign.preheader,
    body: campaign.body,
    ctaLabel: campaign.ctaLabel,
    ctaUrl: campaign.ctaUrl,
    // Le lien de l'essai ne désabonne personne : il mène à la page, sans jeton.
    unsubscribeUrl: `${baseUrl}${NEWSLETTER_UNSUBSCRIBE_PAGE}`,
    isTest: true,
  });
  try {
    await transport.send({ from, to: toEmail, subject: content.subject, html: content.html, text: content.text, idempotencyKey: `newsletter-test:${id}:${(deps.now ?? new Date()).getTime()}` });
  } catch (error) {
    logError('newsletter.test_failed', { campaignId: id }, error);
    throw new HttpError(502, 'SERVICE_UNAVAILABLE', 'L’e-mail d’essai n’a pas pu être envoyé. Vérifiez la configuration des e-mails et réessayez.', { retryable: true });
  }
}

// ---------------------------------------------------------------------------
// Lancement : la liste des destinataires est figée ici
// ---------------------------------------------------------------------------

export async function startCampaign(id: string, admin: unknown, deps: CampaignDeps = {}): Promise<{ recipientCount: number }> {
  mailSetup(deps); // refuse de lancer si rien ne pourrait partir
  const actorId = await resolveActor(prisma, admin);
  const now = deps.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const campaign = await tx.newsletterCampaign.findUnique({ where: { id }, select: { status: true, recipientCount: true } });
    if (!campaign) throw new HttpError(404, 'NOT_FOUND', 'Cette campagne n’existe plus.');
    // Déjà lancée : relancer ne refait rien (aucune seconde liste), l'envoi se poursuit.
    if (campaign.status !== 'DRAFT') return { recipientCount: campaign.recipientCount };

    const subscribers = await tx.newsletterSubscriber.findMany({ where: { status: 'CONFIRMED' }, select: { id: true } });
    if (subscribers.length === 0) throw new HttpError(409, 'CONFLICT', 'Aucune abonnée confirmée pour l’instant : il n’y a personne à qui envoyer.');
    await tx.newsletterDelivery.createMany({ data: subscribers.map((subscriber) => ({ campaignId: id, subscriberId: subscriber.id })), skipDuplicates: true });
    await tx.newsletterCampaign.update({ where: { id }, data: { status: 'SENDING', startedAt: now, recipientCount: subscribers.length } });
    await recordAudit(tx, 'newsletter.campaign', actorId, { campaignId: id, recipients: subscribers.length });
    return { recipientCount: subscribers.length };
  });
}

// ---------------------------------------------------------------------------
// Envoi par lots
// ---------------------------------------------------------------------------

export interface BatchResult {
  sent: number;
  failed: number;
  /** Envois encore à faire (en attente ou à réessayer). */
  remaining: number;
  done: boolean;
}

export async function sendCampaignBatch(id: string, options: { limit?: number; deadline?: number } = {}, deps: CampaignDeps = {}): Promise<BatchResult> {
  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id }, select: CAMPAIGN_SELECT });
  if (!campaign) throw new HttpError(404, 'NOT_FOUND', 'Cette campagne n’existe plus.');
  if (campaign.status === 'DRAFT') throw new HttpError(409, 'CONFLICT', 'Cette campagne n’est pas encore lancée.');
  if (campaign.status === 'SENT') return { sent: 0, failed: 0, remaining: 0, done: true };

  const { baseUrl, from, transport } = mailSetup(deps);
  const storeName = await storeNameOf(deps);
  const now = deps.now ?? new Date();
  const deadline = options.deadline ?? Date.now() + NEWSLETTER_TIME_BUDGET_MS;

  const batch = await prisma.newsletterDelivery.findMany({
    where: { campaignId: id, status: 'PENDING' },
    orderBy: { id: 'asc' },
    take: options.limit ?? NEWSLETTER_BATCH_SIZE,
    select: { id: true, attempts: true, subscriberId: true, subscriber: { select: { email: true, status: true, unsubscribeToken: true } } },
  });

  let sent = 0;
  let failed = 0;
  for (const delivery of batch) {
    if (Date.now() >= deadline) break;
    const { subscriber } = delivery;
    // Désabonnée entre le lancement et cet envoi : elle ne reçoit rien (le désabonnement prime toujours sur une liste figée).
    if (subscriber.status !== 'CONFIRMED') {
      await prisma.newsletterDelivery.update({ where: { id: delivery.id }, data: { status: 'FAILED', lastError: 'Désabonnée avant l’envoi.' } });
      failed += 1;
      continue;
    }
    const link = unsubscribeUrl(baseUrl, subscriber.unsubscribeToken);
    const content = buildNewsletterCampaignEmail({ storeName, subject: campaign.subject, preheader: campaign.preheader, body: campaign.body, ctaLabel: campaign.ctaLabel, ctaUrl: campaign.ctaUrl, unsubscribeUrl: link });
    try {
      await transport.send({ from, to: subscriber.email, subject: content.subject, html: content.html, text: content.text, headers: listUnsubscribeHeaders(link), idempotencyKey: `newsletter:${id}:${delivery.subscriberId}` });
      await prisma.newsletterDelivery.update({ where: { id: delivery.id }, data: { status: 'SENT', sentAt: now, attempts: delivery.attempts + 1, lastError: null } });
      sent += 1;
    } catch (error) {
      const attempts = delivery.attempts + 1;
      const retryable = error instanceof EmailSendError ? error.retryable : true;
      const abandon = !retryable || attempts >= NEWSLETTER_MAX_ATTEMPTS;
      const message = scrubError(error instanceof Error ? error.message : 'Envoi échoué.');
      await prisma.newsletterDelivery.update({ where: { id: delivery.id }, data: { status: abandon ? 'FAILED' : 'PENDING', attempts, lastError: message } });
      if (abandon) failed += 1;
    }
  }

  const remaining = await prisma.newsletterDelivery.count({ where: { campaignId: id, status: 'PENDING' } });
  if (remaining === 0) {
    await prisma.newsletterCampaign.update({ where: { id }, data: { status: 'SENT', finishedAt: now } });
    logInfo('newsletter.campaign_done', { campaignId: id });
  }
  return { sent, failed, remaining, done: remaining === 0 };
}

/** Tâche quotidienne : termine les campagnes en cours, la plus ancienne d'abord, dans le temps accordé. */
export async function processNewsletterQueue(options: { timeBudgetMs?: number } = {}, deps: CampaignDeps = {}): Promise<{ campaigns: number; sent: number; failed: number; remaining: number }> {
  const deadline = Date.now() + (options.timeBudgetMs ?? NEWSLETTER_TIME_BUDGET_MS);
  const running = await prisma.newsletterCampaign.findMany({ where: { status: 'SENDING' }, orderBy: { startedAt: 'asc' }, take: 5, select: { id: true } });
  const totals = { campaigns: 0, sent: 0, failed: 0, remaining: 0 };
  for (const campaign of running) {
    if (Date.now() >= deadline) {
      totals.remaining += await prisma.newsletterDelivery.count({ where: { campaignId: campaign.id, status: 'PENDING' } });
      continue;
    }
    // Plusieurs lots de suite tant qu'il reste du temps : la tâche quotidienne doit pouvoir finir une campagne entière.
    for (;;) {
      const result = await sendCampaignBatch(campaign.id, { deadline }, deps);
      totals.sent += result.sent;
      totals.failed += result.failed;
      if (result.done || Date.now() >= deadline || result.sent + result.failed === 0) {
        totals.remaining += result.remaining;
        break;
      }
    }
    totals.campaigns += 1;
  }
  return totals;
}

export interface NewsletterDailySummary {
  /** Inscriptions jamais confirmées, effacées (7 jours). */
  purged: number;
  /** Messages de confirmation qui n'étaient pas partis et sont partis ce matin. */
  confirmationsSent: number;
  /** E-mails de campagne envoyés ce matin. */
  sent: number;
  failed: number;
  /** Envois de campagne encore à faire (le prochain passage ou la page d'administration les termine). */
  remaining: number;
}

/** Étape de la tâche quotidienne : purge des inscriptions non confirmées, confirmations jamais parties, puis suite des campagnes en cours. */
export async function runNewsletterDailyStep(options: { timeBudgetMs?: number; now?: Date } = {}, deps: CampaignDeps = {}): Promise<NewsletterDailySummary> {
  const now = options.now ?? new Date();
  const purged = await purgeUnconfirmedSubscribers(now);
  const confirmations = await retryUnsentConfirmations({ ...deps, now });
  const queue = await processNewsletterQueue({ ...(options.timeBudgetMs === undefined ? {} : { timeBudgetMs: options.timeBudgetMs }) }, { ...deps, now });
  return { purged, confirmationsSent: confirmations.sent, sent: queue.sent, failed: queue.failed, remaining: queue.remaining };
}
