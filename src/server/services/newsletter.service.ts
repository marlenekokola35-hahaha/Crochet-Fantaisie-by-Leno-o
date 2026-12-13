import { NEWSLETTER_CONFIRMATION_COOLDOWN_MS, NEWSLETTER_CONFIRMATION_PAGE, NEWSLETTER_CONFIRMATION_RETRY_HOURS, NEWSLETTER_CONSENT_TEXT, NEWSLETTER_TOKEN_PATTERN, NEWSLETTER_UNSUBSCRIBE_PAGE, type NewsletterSource } from '@/lib/constants/newsletter';
import { NEWSLETTER_UNCONFIRMED_RETENTION_DAYS } from '@/lib/constants/retention';
import { siteBaseUrl } from '@/lib/shop/seo';
import { prisma } from '@/server/db';
import { generateSessionToken, hashToken } from '@/server/auth/tokens';
import { createResendTransport, getEmailConfig, type EmailTransport } from '@/server/integrations/resend';
import { logError, logInfo } from '@/server/logger';
import { buildNewsletterConfirmationEmail } from '@/server/services/newsletter-templates';
import { getPublicSettings } from '@/server/services/catalog.queries';

// Abonnées de la newsletter (lot F). Principes :
//  - DOUBLE ADHÉSION : la case cochée ne suffit pas ; seule l'abonnée qui clique sur le lien reçu par e-mail est CONFIRMÉE et reçoit les campagnes.
//    Cela prouve que l'adresse est la sienne (personne ne peut inscrire quelqu'un d'autre) et que le consentement est libre et explicite.
//  - La phrase de la case cochée, la date et l'origine sont enregistrées avec l'inscription (preuve du consentement).
//  - Le formulaire public ne révèle jamais si une adresse est déjà inscrite : la réponse est la même dans tous les cas.
//  - Le jeton de confirmation n'existe qu'une fois, dans l'e-mail ; seul son condensat est gardé. Le jeton de désabonnement est propre à
//    l'abonnée, figure dans chaque e-mail, et ne permet rien d'autre que de se désabonner.

export interface NewsletterDeps {
  now?: Date;
  transport?: EmailTransport;
  /** Origine du site pour les liens des e-mails (tests). Par défaut : NEXT_PUBLIC_SITE_URL. */
  baseUrl?: string | null;
  storeName?: string;
}

const isUniqueViolation = (error: unknown): boolean => typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';

export const confirmationUrl = (baseUrl: string, token: string): string => `${baseUrl}${NEWSLETTER_CONFIRMATION_PAGE}?t=${encodeURIComponent(token)}`;
export const unsubscribeUrl = (baseUrl: string, token: string): string => `${baseUrl}${NEWSLETTER_UNSUBSCRIBE_PAGE}?t=${encodeURIComponent(token)}`;

async function resolveStoreName(deps: NewsletterDeps): Promise<string> {
  if (deps.storeName) return deps.storeName;
  try {
    return (await getPublicSettings()).storeName;
  } catch {
    return 'Crochet Fantaisie';
  }
}

/**
 * Envoie (ou renvoie) le message de confirmation. Un NOUVEAU jeton est créé à chaque envoi : l'ancien lien cesse de fonctionner. Au mieux : un
 * échec (pas de clé d'envoi, panne) est journalisé et laisse `confirmationSentAt` vide ; la tâche quotidienne réessaie pendant 48 h.
 */
export async function sendConfirmation(subscriber: { id: string; email: string }, deps: NewsletterDeps = {}): Promise<boolean> {
  const now = deps.now ?? new Date();
  const baseUrl = deps.baseUrl === undefined ? siteBaseUrl() : deps.baseUrl;
  const config = getEmailConfig();
  if (!baseUrl || !config) {
    logInfo('newsletter.confirmation_not_sent', { reason: baseUrl ? 'email_not_configured' : 'site_url_missing' });
    return false;
  }
  const transport = deps.transport ?? createResendTransport(config.apiKey);

  const token = generateSessionToken();
  await prisma.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { confirmTokenHash: hashToken(token) } });
  const storeName = await resolveStoreName(deps);
  const content = buildNewsletterConfirmationEmail({ storeName, confirmUrl: confirmationUrl(baseUrl, token) });
  try {
    await transport.send({ from: config.from, to: subscriber.email, subject: content.subject, html: content.html, text: content.text, idempotencyKey: `newsletter-confirm:${subscriber.id}:${hashToken(token).slice(0, 16)}` });
  } catch (error) {
    logError('newsletter.confirmation_failed', { subscriberId: subscriber.id }, error);
    return false;
  }
  await prisma.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { confirmationSentAt: now } });
  return true;
}

/**
 * Inscription depuis le formulaire. Ne dit jamais à l'appelant si l'adresse existait : toujours le même résultat.
 *  - adresse inconnue : créée EN ATTENTE, message de confirmation envoyé ;
 *  - déjà confirmée : rien (pas de message : on ne dérange pas quelqu'un qui est déjà inscrit) ;
 *  - en attente : nouveau message de confirmation, au plus un toutes les 10 minutes ;
 *  - désabonnée : elle a de nouveau coché la case, donc nouveau consentement et nouveau message de confirmation.
 */
export async function subscribeToNewsletter(input: { email: string; source: NewsletterSource }, deps: NewsletterDeps = {}): Promise<void> {
  const now = deps.now ?? new Date();
  const consent = { consentAt: now, consentText: NEWSLETTER_CONSENT_TEXT, consentSource: input.source };

  let subscriber = await prisma.newsletterSubscriber.findUnique({ where: { email: input.email }, select: { id: true, email: true, status: true, confirmationSentAt: true } });

  if (!subscriber) {
    try {
      subscriber = await prisma.newsletterSubscriber.create({
        data: { email: input.email, status: 'PENDING', unsubscribeToken: generateSessionToken(), ...consent },
        select: { id: true, email: true, status: true, confirmationSentAt: true },
      });
    } catch (error) {
      // Deux envois simultanés pour la même adresse : l'unicité de la base a tranché, la ligne existe.
      if (!isUniqueViolation(error)) throw error;
      subscriber = await prisma.newsletterSubscriber.findUnique({ where: { email: input.email }, select: { id: true, email: true, status: true, confirmationSentAt: true } });
      if (!subscriber) return;
    }
  } else if (subscriber.status === 'CONFIRMED') {
    return;
  } else if (subscriber.status === 'PENDING') {
    const last = subscriber.confirmationSentAt?.getTime() ?? 0;
    if (now.getTime() - last < NEWSLETTER_CONFIRMATION_COOLDOWN_MS) return;
  } else {
    // Désabonnée qui se réinscrit : nouveau consentement, retour en attente de confirmation.
    await prisma.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { status: 'PENDING', unsubscribedAt: null, confirmedAt: null, confirmationSentAt: null, confirmTokenHash: null, ...consent } });
  }

  await sendConfirmation(subscriber, deps);
}

export type ConfirmResult = 'confirmed' | 'already' | 'invalid';

/** Lien de confirmation cliqué. Idempotent : un deuxième clic dit « déjà confirmée ». Un jeton de forme inconnue n'atteint jamais la base. */
export async function confirmNewsletterSubscription(token: string, now: Date = new Date()): Promise<ConfirmResult> {
  if (!NEWSLETTER_TOKEN_PATTERN.test(token)) return 'invalid';
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { confirmTokenHash: hashToken(token) }, select: { id: true, status: true } });
  if (!subscriber || subscriber.status === 'UNSUBSCRIBED') return 'invalid';
  if (subscriber.status === 'CONFIRMED') return 'already';
  await prisma.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { status: 'CONFIRMED', confirmedAt: now } });
  return 'confirmed';
}

export type UnsubscribeResult = 'unsubscribed' | 'already' | 'invalid';

/** Désabonnement par le jeton de l'e-mail. Efface le jeton de confirmation : un ancien lien de confirmation ne peut pas la réinscrire. */
export async function unsubscribeFromNewsletter(token: string, now: Date = new Date()): Promise<UnsubscribeResult> {
  if (!NEWSLETTER_TOKEN_PATTERN.test(token)) return 'invalid';
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token }, select: { id: true, status: true } });
  if (!subscriber) return 'invalid';
  if (subscriber.status === 'UNSUBSCRIBED') return 'already';
  await prisma.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { status: 'UNSUBSCRIBED', unsubscribedAt: now, confirmTokenHash: null } });
  return 'unsubscribed';
}

/** Tâche quotidienne : renvoie les confirmations jamais parties (pas de clé d'envoi un jour, panne) pendant 48 h. */
export async function retryUnsentConfirmations(deps: NewsletterDeps = {}): Promise<{ attempted: number; sent: number }> {
  const now = deps.now ?? new Date();
  const since = new Date(now.getTime() - NEWSLETTER_CONFIRMATION_RETRY_HOURS * 3_600_000);
  const rows = await prisma.newsletterSubscriber.findMany({ where: { status: 'PENDING', confirmationSentAt: null, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' }, take: 50, select: { id: true, email: true } });
  let sent = 0;
  for (const row of rows) if (await sendConfirmation(row, deps)) sent += 1;
  return { attempted: rows.length, sent };
}

/** Tâche quotidienne : efface les inscriptions jamais confirmées après 7 jours (l'adresse n'a pas été prouvée). */
export async function purgeUnconfirmedSubscribers(now: Date = new Date()): Promise<number> {
  const limit = new Date(now.getTime() - NEWSLETTER_UNCONFIRMED_RETENTION_DAYS * 86_400_000);
  const result = await prisma.newsletterSubscriber.deleteMany({ where: { status: 'PENDING', createdAt: { lt: limit } } });
  return result.count;
}

// ---------------------------------------------------------------------------
// Back-office
// ---------------------------------------------------------------------------

export interface SubscriberRow {
  id: string;
  email: string;
  status: 'PENDING' | 'CONFIRMED' | 'UNSUBSCRIBED';
  consentAt: Date;
  confirmedAt: Date | null;
  unsubscribedAt: Date | null;
}

export interface NewsletterOverview {
  counts: { pending: number; confirmed: number; unsubscribed: number };
  rows: SubscriberRow[];
}

const SUBSCRIBER_SELECT = { id: true, email: true, status: true, consentAt: true, confirmedAt: true, unsubscribedAt: true } as const;

export async function getNewsletterOverview(limit = 200): Promise<NewsletterOverview> {
  const [pending, confirmed, unsubscribed, rows] = await Promise.all([
    prisma.newsletterSubscriber.count({ where: { status: 'PENDING' } }),
    prisma.newsletterSubscriber.count({ where: { status: 'CONFIRMED' } }),
    prisma.newsletterSubscriber.count({ where: { status: 'UNSUBSCRIBED' } }),
    prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' }, take: limit, select: SUBSCRIBER_SELECT }),
  ]);
  return { counts: { pending, confirmed, unsubscribed }, rows };
}

export async function listAllSubscribers(): Promise<SubscriberRow[]> {
  return prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' }, select: SUBSCRIBER_SELECT });
}

const day = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : '');

/** Export CSV (UTF-8 avec BOM : Excel lit les accents). Les valeurs commençant par = + - @ sont neutralisées contre l'injection de formule. */
export function subscribersToCsv(rows: readonly SubscriberRow[]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [['E-mail', 'Statut', 'Consentement le', 'Confirmée le', 'Désabonnée le'].map(cell).join(';')];
  const labels = { PENDING: 'En attente', CONFIRMED: 'Confirmée', UNSUBSCRIBED: 'Désabonnée' } as const;
  for (const row of rows) lines.push([cell(row.email), cell(labels[row.status]), cell(day(row.consentAt)), cell(day(row.confirmedAt)), cell(day(row.unsubscribedAt))].join(';'));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
