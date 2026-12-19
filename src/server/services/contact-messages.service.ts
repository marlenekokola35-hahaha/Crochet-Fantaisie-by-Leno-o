import { Prisma, type ContactMessage } from '@prisma/client';
import { CONTACT_FORM_UNAVAILABLE_MESSAGE } from '@/content/contact-messages';
import { BRAND_CONTACT } from '@/content/teaser';
import { MESSAGE_LIST_LIMIT, MESSAGE_NOTE_MAX, MESSAGE_RETENTION, SUSPECT_MESSAGE_NOTE, messageDedupeKey, type MessageSource, type MessageStatus } from '@/lib/constants/messages';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { whatsappLink } from '@/lib/shop/whatsapp';
import type { ContactInput } from '@/lib/validation/contact.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { logError, logInfo } from '@/server/logger';
import { sendMessageAlertNow } from '@/server/services/notifications.service';

// Messages des clientes à Leno'o. Principe : le message est ENREGISTRÉ d'abord, l'alerte e-mail suit.
// Une panne de Resend, une clé absente ou le plafond d'e-mails atteint ne font jamais perdre un message : il apparaît dans
// l'onglet « Messages » de l'admin avec sa pastille, et l'alerte part dès que possible (tâche quotidienne en secours).

const isUniqueViolation = (error: unknown): boolean => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
const DAY_MS = 86_400_000;

export interface CreateMessageOptions {
  source?: MessageSource;
  /** Chemin de la page d'où la cliente a écrit (sans paramètre). */
  pagePath?: string | null;
  context?: Prisma.InputJsonValue;
  /** false : le plafond quotidien d'e-mails est atteint ; le message est gardé, seule l'alerte e-mail est sautée. */
  emailAllowed?: boolean;
  /** Reçu avec le champ anti-robots rempli : gardé mais rangé en « Traité » avec une note, sans pastille ni alerte e-mail. */
  suspect?: boolean;
}

/** Garde seulement le chemin d'une page (jamais de paramètre ni d'adresse complète) ; null si ce n'est pas un chemin du site. */
export function cleanPagePath(value: string | null | undefined): string | null {
  if (!value) return null;
  const path = value.split(/[?#]/)[0]?.trim() ?? '';
  return /^\/[A-Za-z0-9\-_/]{0,120}$/.test(path) ? path : null;
}

/** Met l'alerte e-mail en file et tente l'envoi immédiat. Ne lève JAMAIS : le message est déjà enregistré. */
async function queueAlert(messageId: string): Promise<void> {
  try {
    const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { notificationEmail: true } });
    if (!settings?.notificationEmail) {
      logError('contact.no_recipient');
      return;
    }
    const dedupeKey = messageDedupeKey(messageId);
    try {
      await prisma.emailNotification.create({ data: { type: 'CONTACT_MESSAGE_SELLER', toEmail: settings.notificationEmail, dedupeKey, nextAttemptAt: new Date() }, select: { id: true } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error; // déjà en file : on tente seulement l'envoi
    }
    await sendMessageAlertNow(dedupeKey);
  } catch (error) {
    logError('contact.alert_failed', {}, error);
  }
}

/**
 * Enregistre le message d'une cliente, puis met l'alerte e-mail en file. Une même saisie envoyée deux fois (clé d'idempotence) ne crée
 * qu'un message et ne déclenche pas de second e-mail. Si la base est indisponible : 503 (rien n'a été gardé, la cliente peut réessayer).
 */
export async function createContactMessage(input: ContactInput, options: CreateMessageOptions = {}): Promise<{ id: string; duplicate: boolean }> {
  let id: string;
  try {
    const row = await prisma.contactMessage.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        source: options.source ?? 'CONTACT_FORM',
        topic: input.topic,
        name: input.name,
        replyChannel: input.replyChannel,
        phoneE164: input.phoneE164 ?? null,
        email: input.email ?? null,
        orderReference: input.orderReference ?? null,
        message: input.message,
        pagePath: cleanPagePath(options.pagePath),
        ...(options.context !== undefined ? { context: options.context } : {}),
        ...(options.suspect ? { status: 'DONE' as const, readAt: new Date(), doneAt: new Date(), internalNote: SUSPECT_MESSAGE_NOTE } : {}),
      },
      select: { id: true },
    });
    id = row.id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      const existing = await prisma.contactMessage.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true } });
      if (existing) return { id: existing.id, duplicate: true };
    }
    logError('contact.store_failed', { topic: input.topic }, error);
    throw new HttpError(503, 'SERVICE_UNAVAILABLE', CONTACT_FORM_UNAVAILABLE_MESSAGE, { retryable: true });
  }

  logInfo('contact.stored', { topic: input.topic, channel: input.replyChannel, source: options.source ?? 'CONTACT_FORM', suspect: options.suspect === true });
  if (options.suspect) return { id, duplicate: false }; // pas d'alerte pour un message suspect
  if (options.emailAllowed === false) logInfo('contact.email_skipped_daily_cap');
  else await queueAlert(id);
  return { id, duplicate: false };
}

/**
 * Lien WhatsApp vers Leno'o avec le message déjà écrit. Le numéro vient des Réglages (le changer là suffit, rien n'est écrit en dur dans les
 * boutons) ; repli sur le numéro de la marque si les Réglages n'en ont pas ou si la base ne répond pas. Null seulement si aucun numéro n'est valide.
 */
export async function resolveSellerWhatsappUrl(text: string): Promise<string | null> {
  try {
    const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { sellerWhatsApp: true } });
    const link = whatsappLink(settings?.sellerWhatsApp, text);
    if (link) return link;
  } catch (error) {
    logError('contact.whatsapp_lookup_failed', {}, error);
  }
  return whatsappLink(BRAND_CONTACT.phone, text);
}

// ---------------------------------------------------------------------------
// Back-office
// ---------------------------------------------------------------------------

export interface MessageFilter {
  status?: MessageStatus;
  source?: MessageSource;
  q?: string;
}

export async function listContactMessages(filter: MessageFilter = {}): Promise<{ items: ContactMessage[]; total: number }> {
  const q = filter.q?.trim();
  const where: Prisma.ContactMessageWhereInput = {
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.source ? { source: filter.source } : {}),
    ...(q
      ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { message: { contains: q, mode: 'insensitive' } }, { phoneE164: { contains: q.replace(/[^\d+]/g, '') || q } }, { email: { contains: q, mode: 'insensitive' } }] }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, take: MESSAGE_LIST_LIMIT }),
    prisma.contactMessage.count({ where }),
  ]);
  return { items, total };
}

export async function getContactMessage(id: string): Promise<ContactMessage | null> {
  return prisma.contactMessage.findUnique({ where: { id } });
}

/** Nombre de messages « Nouveau » (pastille du menu). Ne lève JAMAIS : un compteur ne doit pas casser une page de l'admin. */
export async function countNewContactMessages(): Promise<number> {
  try {
    return await prisma.contactMessage.count({ where: { status: 'NEW' } });
  } catch (error) {
    logError('contact.count_failed', {}, error);
    return 0;
  }
}

/** Compte par statut, pour les filtres de la liste. */
export async function countContactMessagesByStatus(): Promise<Record<MessageStatus | 'ALL', number>> {
  const groups = await prisma.contactMessage.groupBy({ by: ['status'], _count: { _all: true } });
  const counts: Record<MessageStatus | 'ALL', number> = { NEW: 0, READ: 0, DONE: 0, ALL: 0 };
  for (const group of groups) {
    counts[group.status] = group._count._all;
    counts.ALL += group._count._all;
  }
  return counts;
}

/** Ouvrir un message le passe de « Nouveau » à « Lu » (sans toucher à un message déjà lu ou traité). Vrai s'il a changé. */
export async function markContactMessageRead(id: string, now: Date = new Date()): Promise<boolean> {
  const result = await prisma.contactMessage.updateMany({ where: { id, status: 'NEW' }, data: { status: 'READ', readAt: now } });
  return result.count === 1;
}

/** Change le statut. « Nouveau » remet les dates à zéro ; « Traité » date le traitement (point de départ de la rétention). */
export async function setContactMessageStatus(id: string, status: MessageStatus, now: Date = new Date()): Promise<boolean> {
  const current = await prisma.contactMessage.findUnique({ where: { id }, select: { readAt: true } });
  if (!current) return false;
  const data: Prisma.ContactMessageUpdateInput =
    status === 'NEW' ? { status, readAt: null, doneAt: null } : status === 'READ' ? { status, readAt: current.readAt ?? now, doneAt: null } : { status, readAt: current.readAt ?? now, doneAt: now };
  const result = await prisma.contactMessage.updateMany({ where: { id }, data });
  return result.count === 1;
}

export async function setContactMessageNote(id: string, note: string): Promise<boolean> {
  const clean = note.replace(/\r\n?/g, '\n').trim().slice(0, MESSAGE_NOTE_MAX);
  const result = await prisma.contactMessage.updateMany({ where: { id }, data: { internalNote: clean === '' ? null : clean } });
  return result.count === 1;
}

/** État de l'alerte e-mail d'un message, pour la fiche de l'admin (null : aucune alerte en file, par exemple plafond atteint). */
export async function getMessageAlertStatus(id: string): Promise<{ status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED'; sentAt: Date | null } | null> {
  const row = await prisma.emailNotification.findUnique({ where: { dedupeKey: messageDedupeKey(id) }, select: { status: true, sentAt: true } });
  return row ? { status: row.status, sentAt: row.sentAt } : null;
}

/**
 * Rétention (tâche quotidienne) : efface les coordonnées (nom, téléphone, e-mail, référence, contexte) 90 jours après « Traité » et, au plus,
 * 12 mois après réception. Le texte du message et le sujet restent, sans nom ni coordonnées. Retourne le nombre de messages concernés.
 */
export async function purgeContactMessageContacts(now: Date = new Date()): Promise<number> {
  const doneBefore = new Date(now.getTime() - MESSAGE_RETENTION.afterDoneDays * DAY_MS);
  const receivedBefore = new Date(now);
  receivedBefore.setMonth(receivedBefore.getMonth() - MESSAGE_RETENTION.maxMonths);
  const result = await prisma.contactMessage.updateMany({
    where: { contactPurgedAt: null, OR: [{ status: 'DONE', doneAt: { lte: doneBefore } }, { createdAt: { lte: receivedBefore } }] },
    data: { name: 'Cliente', phoneE164: null, email: null, orderReference: null, context: Prisma.DbNull, contactPurgedAt: now },
  });
  return result.count;
}
