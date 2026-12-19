import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContactInput } from '@/lib/validation/contact.schema';

const { db, sendMessageAlertNow } = vi.hoisted(() => ({
  db: {
    contactMessage: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn(), groupBy: vi.fn() },
    storeSettings: { findUnique: vi.fn() },
    emailNotification: { create: vi.fn(), findUnique: vi.fn() },
  },
  sendMessageAlertNow: vi.fn(),
}));
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/notifications.service', () => ({ sendMessageAlertNow }));

import { BRAND_CONTACT } from '@/content/teaser';
import {
  cleanPagePath,
  countNewContactMessages,
  createContactMessage,
  markContactMessageRead,
  purgeContactMessageContacts,
  resolveSellerWhatsappUrl,
  setContactMessageNote,
  setContactMessageStatus,
} from '@/server/services/contact-messages.service';

const input = (overrides: Partial<ContactInput> = {}): ContactInput => ({
  topic: 'PRODUCT',
  name: 'Awa Koné',
  replyChannel: 'WHATSAPP',
  phoneE164: '+2250700000000',
  email: undefined,
  orderReference: undefined,
  message: 'Bonjour, la robe Aria est-elle disponible ?',
  idempotencyKey: '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11',
  ...overrides,
});

const uniqueViolation = () => new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' });

beforeEach(() => {
  vi.clearAllMocks();
  db.contactMessage.create.mockResolvedValue({ id: 'msg1' });
  db.storeSettings.findUnique.mockResolvedValue({ notificationEmail: 'leno@example.com' });
  db.emailNotification.create.mockResolvedValue({ id: 'mail1' });
  sendMessageAlertNow.mockResolvedValue(null);
});

describe('createContactMessage', () => {
  it('enregistre le message d’abord, puis met l’alerte e-mail en file et tente l’envoi immédiat', async () => {
    const result = await createContactMessage(input(), { pagePath: '/contact?x=1' });
    expect(result).toEqual({ id: 'msg1', duplicate: false });
    expect(db.contactMessage.create.mock.calls[0]![0].data).toMatchObject({
      idempotencyKey: '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11',
      source: 'CONTACT_FORM',
      topic: 'PRODUCT',
      name: 'Awa Koné',
      phoneE164: '+2250700000000',
      email: null,
      pagePath: '/contact',
    });
    expect(db.emailNotification.create.mock.calls[0]![0].data).toMatchObject({ type: 'CONTACT_MESSAGE_SELLER', toEmail: 'leno@example.com', dedupeKey: 'message:msg1' });
    expect(sendMessageAlertNow).toHaveBeenCalledWith('message:msg1');
    // L'enregistrement passe avant la mise en file.
    expect(db.contactMessage.create.mock.invocationCallOrder[0]!).toBeLessThan(db.emailNotification.create.mock.invocationCallOrder[0]!);
  });

  it('la même saisie envoyée deux fois ne crée qu’un message et ne renvoie pas d’e-mail', async () => {
    db.contactMessage.create.mockRejectedValueOnce(uniqueViolation());
    db.contactMessage.findUnique.mockResolvedValueOnce({ id: 'msg1' });
    const result = await createContactMessage(input());
    expect(result).toEqual({ id: 'msg1', duplicate: true });
    expect(db.emailNotification.create).not.toHaveBeenCalled();
    expect(sendMessageAlertNow).not.toHaveBeenCalled();
  });

  it('plafond quotidien d’e-mails atteint : le message est gardé, aucune alerte n’est mise en file', async () => {
    const result = await createContactMessage(input(), { emailAllowed: false });
    expect(result.duplicate).toBe(false);
    expect(db.contactMessage.create).toHaveBeenCalledTimes(1);
    expect(db.emailNotification.create).not.toHaveBeenCalled();
    expect(sendMessageAlertNow).not.toHaveBeenCalled();
  });

  it('aucune adresse de notification : le message est gardé, pas d’alerte, pas d’erreur', async () => {
    db.storeSettings.findUnique.mockResolvedValueOnce({ notificationEmail: null });
    await expect(createContactMessage(input())).resolves.toMatchObject({ id: 'msg1' });
    expect(db.emailNotification.create).not.toHaveBeenCalled();
  });

  it('une panne de Resend ou de la file ne fait jamais perdre ni échouer le message', async () => {
    db.emailNotification.create.mockRejectedValueOnce(new Error('boom'));
    await expect(createContactMessage(input())).resolves.toMatchObject({ id: 'msg1', duplicate: false });
    sendMessageAlertNow.mockRejectedValueOnce(new Error('resend down'));
    await expect(createContactMessage(input({ idempotencyKey: '1b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11' }))).resolves.toMatchObject({ id: 'msg1' });
  });

  it('alerte déjà en file (doublon de clé) : on tente seulement l’envoi', async () => {
    db.emailNotification.create.mockRejectedValueOnce(uniqueViolation());
    await createContactMessage(input());
    expect(sendMessageAlertNow).toHaveBeenCalledWith('message:msg1');
  });

  it('base indisponible : 503 (rien n’a été gardé, la cliente peut réessayer)', async () => {
    db.contactMessage.create.mockRejectedValueOnce(new Error('connexion refusée'));
    await expect(createContactMessage(input())).rejects.toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
    expect(db.emailNotification.create).not.toHaveBeenCalled();
  });
});

describe('message suspect (champ anti-robots rempli)', () => {
  it('est gardé, rangé en « Traité » avec la note « Suspect », sans pastille et sans alerte e-mail', async () => {
    const result = await createContactMessage(input(), { suspect: true });
    expect(result).toEqual({ id: 'msg1', duplicate: false });
    const data = db.contactMessage.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ status: 'DONE', internalNote: 'Suspect : champ anti-robots rempli (aucune alerte envoyée).', name: 'Awa Koné', message: 'Bonjour, la robe Aria est-elle disponible ?' });
    expect(data.doneAt).toBeInstanceOf(Date);
    expect(db.emailNotification.create).not.toHaveBeenCalled();
    expect(sendMessageAlertNow).not.toHaveBeenCalled();
  });

  it('un message normal n’a ni statut ni note imposés (il reste « Nouveau »)', async () => {
    await createContactMessage(input());
    const data = db.contactMessage.create.mock.calls[0]![0].data;
    expect(data).not.toHaveProperty('status');
    expect(data).not.toHaveProperty('internalNote');
  });
});

describe('cleanPagePath', () => {
  it('garde le chemin seulement, jamais de paramètre ni d’adresse complète', () => {
    expect(cleanPagePath('/contact?utm=1#haut')).toBe('/contact');
    expect(cleanPagePath('/robes/robe-aria')).toBe('/robes/robe-aria');
    expect(cleanPagePath('https://autre.example/x')).toBeNull();
    expect(cleanPagePath('//autre.example')).toBeNull();
    expect(cleanPagePath('/<script>')).toBeNull();
    expect(cleanPagePath(null)).toBeNull();
  });
});

describe('suivi dans l’admin', () => {
  const NOW = new Date('2026-12-15T10:00:00Z');

  it('ouvrir un message « Nouveau » le passe en « Lu » ; un message déjà lu ou traité n’est pas touché', async () => {
    db.contactMessage.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(markContactMessageRead('msg1', NOW)).resolves.toBe(true);
    expect(db.contactMessage.updateMany).toHaveBeenCalledWith({ where: { id: 'msg1', status: 'NEW' }, data: { status: 'READ', readAt: NOW } });
    db.contactMessage.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(markContactMessageRead('msg1', NOW)).resolves.toBe(false);
  });

  it('« Traité » date le traitement (départ de la rétention) ; « Nouveau » remet les dates à zéro', async () => {
    db.contactMessage.findUnique.mockResolvedValue({ readAt: null });
    db.contactMessage.updateMany.mockResolvedValue({ count: 1 });
    await setContactMessageStatus('msg1', 'DONE', NOW);
    expect(db.contactMessage.updateMany.mock.calls[0]![0].data).toEqual({ status: 'DONE', readAt: NOW, doneAt: NOW });
    await setContactMessageStatus('msg1', 'NEW', NOW);
    expect(db.contactMessage.updateMany.mock.calls[1]![0].data).toEqual({ status: 'NEW', readAt: null, doneAt: null });
    db.contactMessage.findUnique.mockResolvedValueOnce(null);
    await expect(setContactMessageStatus('absent', 'READ', NOW)).resolves.toBe(false);
  });

  it('la note est nettoyée et plafonnée ; vide = effacée', async () => {
    db.contactMessage.updateMany.mockResolvedValue({ count: 1 });
    await setContactMessageNote('msg1', `  à rappeler\r\njeudi ${'x'.repeat(2000)}`);
    const note = db.contactMessage.updateMany.mock.calls[0]![0].data.internalNote as string;
    expect(note.startsWith('à rappeler\njeudi')).toBe(true);
    expect(note.length).toBe(1000);
    await setContactMessageNote('msg1', '   ');
    expect(db.contactMessage.updateMany.mock.calls[1]![0].data.internalNote).toBeNull();
  });

  it('le compteur de la pastille ne lève jamais : 0 si la base ne répond pas', async () => {
    db.contactMessage.count.mockResolvedValueOnce(3);
    await expect(countNewContactMessages()).resolves.toBe(3);
    db.contactMessage.count.mockRejectedValueOnce(new Error('base'));
    await expect(countNewContactMessages()).resolves.toBe(0);
  });
});

describe('rétention des coordonnées', () => {
  it('efface les coordonnées 90 jours après « Traité » et 12 mois après réception au plus, sans toucher au texte', async () => {
    db.contactMessage.updateMany.mockResolvedValueOnce({ count: 4 });
    const now = new Date('2026-12-15T10:00:00Z');
    await expect(purgeContactMessageContacts(now)).resolves.toBe(4);
    const call = db.contactMessage.updateMany.mock.calls[0]![0];
    expect(call.where.contactPurgedAt).toBeNull();
    const [done, received] = call.where.OR;
    expect(done.status).toBe('DONE');
    expect(done.doneAt.lte.toISOString()).toBe('2026-09-16T10:00:00.000Z'); // 90 jours avant
    expect(received.createdAt.lte.toISOString()).toBe('2025-12-15T10:00:00.000Z'); // 12 mois avant
    expect(call.data).toMatchObject({ name: 'Cliente', phoneE164: null, email: null, orderReference: null, contactPurgedAt: now });
    expect(call.data).not.toHaveProperty('message');
    expect(call.data).not.toHaveProperty('topic');
  });
});

describe('resolveSellerWhatsappUrl', () => {
  it('utilise le numéro des Réglages, avec le message de la cliente encodé (changer le numéro là suffit)', async () => {
    db.storeSettings.findUnique.mockResolvedValueOnce({ sellerWhatsApp: '+225 05 11 22 33 44' });
    const url = await resolveSellerWhatsappUrl('Bonjour Leno’o, une robe en 40 ?');
    expect(url).toBe(`https://wa.me/2250511223344?text=${encodeURIComponent('Bonjour Leno’o, une robe en 40 ?')}`);
  });

  it('retombe sur le numéro de la marque si les Réglages n’en ont pas, ou si la base ne répond pas', async () => {
    const brand = BRAND_CONTACT.phone.replace(/\D/g, '');
    db.storeSettings.findUnique.mockResolvedValueOnce({ sellerWhatsApp: null });
    expect(await resolveSellerWhatsappUrl('Bonjour')).toBe(`https://wa.me/${brand}?text=Bonjour`);
    db.storeSettings.findUnique.mockRejectedValueOnce(new Error('base'));
    expect(await resolveSellerWhatsappUrl('Bonjour')).toBe(`https://wa.me/${brand}?text=Bonjour`);
  });
});
