import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';
import { feedbackInputSchema } from '@/lib/validation/feedback.schema';

const { db, revalidateTestimonials } = vi.hoisted(() => ({
  db: {
    feedback: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), aggregate: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn(), groupBy: vi.fn() },
    reservation: { findUnique: vi.fn() },
    storeSettings: { findUnique: vi.fn() },
    emailNotification: { createMany: vi.fn() },
  },
  revalidateTestimonials: vi.fn(),
}));
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/catalog-cache', () => ({ revalidateTestimonials }));

import {
  anonymizeFeedbackOfCustomer,
  countNewFeedback,
  deleteFeedback,
  getPublicFeedbackSummary,
  purgeFeedbackContacts,
  submitFeedback,
  updateFeedback,
} from '@/server/services/feedback.service';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const parse = (overrides: Record<string, unknown> = {}) => feedbackInputSchema.parse({ siteRating: 5, idempotencyKey: KEY, ...overrides });
const NOW = new Date('2026-12-16T10:00:00Z');

beforeEach(() => {
  vi.clearAllMocks();
  db.feedback.create.mockResolvedValue({ id: 'fb_12345678' });
  db.storeSettings.findUnique.mockResolvedValue({ notificationEmail: 'leno@example.com' });
  db.emailNotification.createMany.mockResolvedValue({ count: 1 });
  db.reservation.findUnique.mockResolvedValue(null);
});

describe('submitFeedback', () => {
  it('enregistre le retour, puis met l’alerte à Leno’o dans la boîte d’envoi', async () => {
    const result = await submitFeedback(parse({ serviceRating: 4, topics: ['PRICES'], message: 'Très belle expérience' }));
    expect(result).toEqual({ id: 'fb_12345678', duplicate: false });
    expect(db.feedback.create.mock.calls[0]![0].data).toMatchObject({ idempotencyKey: KEY, siteRating: 5, serviceRating: 4, topics: ['PRICES'], message: 'Très belle expérience', wantsReply: false, contactEmail: null, contactPhone: null, firstName: null, reservationId: null });
    expect(db.emailNotification.createMany).toHaveBeenCalledWith({ data: [{ dedupeKey: 'feedback:fb_12345678', type: 'FEEDBACK_ALERT_SELLER', toEmail: 'leno@example.com' }], skipDuplicates: true });
  });

  it('coordonnées gardées SEULEMENT si la cliente demande une réponse ; prénom SEULEMENT avec l’accord d’affichage', async () => {
    await submitFeedback(parse({ email: 'awa@example.com', dialCode: '225', phone: '07 00 00 00 00', firstName: 'Awa', message: 'Merci' }));
    expect(db.feedback.create.mock.calls[0]![0].data).toMatchObject({ wantsReply: false, contactEmail: null, contactPhone: null, publishConsent: false, firstName: null });
    await submitFeedback(parse({ idempotencyKey: '1b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11', wantsReply: true, email: 'awa@example.com', dialCode: '225', phone: '07 00 00 00 00', publishConsent: true, firstName: 'Awa', message: 'Merci' }));
    expect(db.feedback.create.mock.calls[1]![0].data).toMatchObject({ wantsReply: true, contactEmail: 'awa@example.com', contactPhone: '+2250700000000', publishConsent: true, firstName: 'Awa' });
  });

  it('une référence de réservation connue marque la cliente « vérifiée » ; inconnue : enregistré quand même, sans rien dire', async () => {
    db.reservation.findUnique.mockResolvedValueOnce({ id: 'res_1', customerId: 'cus_1' });
    await submitFeedback(parse({ reservationReference: 'LOC-7K3M9QXP' }));
    expect(db.reservation.findUnique).toHaveBeenCalledWith({ where: { reference: 'LOC-7K3M9QXP' }, select: { id: true, customerId: true } });
    expect(db.feedback.create.mock.calls[0]![0].data).toMatchObject({ reservationId: 'res_1', customerId: 'cus_1' });
    await submitFeedback(parse({ idempotencyKey: '2b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11', reservationReference: 'LOC-AAAAAAAA' }));
    expect(db.feedback.create.mock.calls[1]![0].data).toMatchObject({ reservationId: null, customerId: null });
  });

  it('le même envoi rejoué ne crée rien et ne renvoie pas d’alerte', async () => {
    db.feedback.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: 'test' }));
    expect(await submitFeedback(parse())).toEqual({ id: null, duplicate: true });
    expect(db.emailNotification.createMany).not.toHaveBeenCalled();
  });

  it('une panne de la boîte d’envoi n’annule jamais le retour ; une autre panne de base remonte', async () => {
    db.emailNotification.createMany.mockRejectedValueOnce(new Error('boom'));
    await expect(submitFeedback(parse())).resolves.toMatchObject({ duplicate: false });
    db.storeSettings.findUnique.mockResolvedValueOnce({ notificationEmail: null });
    await expect(submitFeedback(parse({ idempotencyKey: '3b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11' }))).resolves.toMatchObject({ duplicate: false });
    db.feedback.create.mockRejectedValueOnce(new Error('connexion perdue'));
    await expect(submitFeedback(parse({ idempotencyKey: '4b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11' }))).rejects.toThrow('connexion perdue');
  });
});

describe('getPublicFeedbackSummary', () => {
  const quote = (id: string, extra: Record<string, unknown> = {}) => ({ id, firstName: 'Awa', message: 'Magnifique', siteRating: 5, reservationId: null, createdAt: new Date('2026-12-10T08:00:00Z'), ...extra });

  it('sous le seuil de 5 retours : pas d’étoiles ni de moyenne (une moyenne sur 4 avis ne dit rien)', async () => {
    db.feedback.aggregate.mockResolvedValue({ _avg: { siteRating: 5 }, _count: { siteRating: 4 } });
    db.feedback.findMany.mockResolvedValue([]);
    expect(await getPublicFeedbackSummary()).toEqual({ count: 4, average: null, showStars: false, comments: [] });
  });

  it('à partir de 5 retours : moyenne sur TOUTES les notes, arrondie au dixième', async () => {
    db.feedback.aggregate.mockResolvedValue({ _avg: { siteRating: 4.5714 }, _count: { siteRating: 7 } });
    db.feedback.findMany.mockResolvedValue([]);
    expect(await getPublicFeedbackSummary()).toMatchObject({ count: 7, average: 4.6, showStars: true });
  });

  it('les citations viennent seulement des retours publiés ET autorisés, bien notés, avec prénom et texte', async () => {
    db.feedback.aggregate.mockResolvedValue({ _avg: { siteRating: 5 }, _count: { siteRating: 9 } });
    db.feedback.findMany.mockResolvedValue([quote('a', { reservationId: 'res_1' }), quote('b', { firstName: null })]);
    const summary = await getPublicFeedbackSummary();
    expect(db.feedback.findMany.mock.calls[0]![0].where).toMatchObject({ isPublished: true, publishConsent: true, siteRating: { gte: 4 }, message: { not: null }, firstName: { not: null } });
    expect(db.feedback.findMany.mock.calls[0]![0].take).toBe(3);
    expect(summary.comments).toEqual([{ id: 'a', firstName: 'Awa', message: 'Magnifique', rating: 5, verified: true, date: '2026-12-10' }]);
  });

  it('ne lève jamais : sans base, l’accueil s’affiche sans étoiles', async () => {
    db.feedback.aggregate.mockRejectedValue(new Error('base'));
    expect(await getPublicFeedbackSummary()).toEqual({ count: 0, average: null, showStars: false, comments: [] });
  });
});

describe('updateFeedback', () => {
  const current = (extra: Record<string, unknown> = {}) => ({ publishConsent: true, message: 'Magnifique', firstName: 'Awa', isPublished: false, status: 'NEW', treatedAt: null, ...extra });

  it('« Traité » date le traitement (début des 90 jours) ; « Lu » le remet à zéro', async () => {
    db.feedback.findUnique.mockResolvedValue(current());
    db.feedback.update.mockResolvedValue({ isPublished: false });
    await updateFeedback('fb_1', { status: 'TREATED' }, NOW);
    expect(db.feedback.update.mock.calls[0]![0].data).toEqual({ status: 'TREATED', treatedAt: NOW });
    await updateFeedback('fb_1', { status: 'SEEN' }, NOW);
    expect(db.feedback.update.mock.calls[1]![0].data).toEqual({ status: 'SEEN', treatedAt: null });
    expect(revalidateTestimonials).not.toHaveBeenCalled();
  });

  it('afficher un retour : seulement avec l’accord de la cliente, un texte et un prénom (sinon 409) ; l’accueil est alors rafraîchi', async () => {
    db.feedback.update.mockResolvedValue({ isPublished: true });
    for (const bad of [{ publishConsent: false }, { message: null }, { firstName: null }]) {
      db.feedback.findUnique.mockResolvedValueOnce(current(bad));
      await expect(updateFeedback('fb_1', { isPublished: true })).rejects.toMatchObject({ status: 409 });
    }
    expect(db.feedback.update).not.toHaveBeenCalled();
    db.feedback.findUnique.mockResolvedValueOnce(current());
    await expect(updateFeedback('fb_1', { isPublished: true })).resolves.toEqual({ isPublished: true });
    expect(revalidateTestimonials).toHaveBeenCalledTimes(1);
  });

  it('retirer un retour du site est toujours permis', async () => {
    db.feedback.findUnique.mockResolvedValueOnce(current({ publishConsent: false, isPublished: true }));
    db.feedback.update.mockResolvedValue({ isPublished: false });
    await expect(updateFeedback('fb_1', { isPublished: false })).resolves.toEqual({ isPublished: false });
  });

  it('retour introuvable : 404', async () => {
    db.feedback.findUnique.mockResolvedValueOnce(null);
    await expect(updateFeedback('absent', { status: 'SEEN' })).rejects.toBeInstanceOf(HttpError);
  });
});

describe('deleteFeedback', () => {
  it('supprime et rafraîchit l’accueil ; introuvable : 404', async () => {
    db.feedback.delete.mockResolvedValueOnce({});
    await deleteFeedback('fb_1');
    expect(revalidateTestimonials).toHaveBeenCalledTimes(1);
    db.feedback.delete.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('absent', { code: 'P2025', clientVersion: 'test' }));
    await expect(deleteFeedback('absent')).rejects.toMatchObject({ status: 404 });
  });
});

describe('countNewFeedback', () => {
  it('ne lève jamais : 0 si la base ne répond pas', async () => {
    db.feedback.count.mockResolvedValueOnce(4);
    expect(await countNewFeedback()).toBe(4);
    db.feedback.count.mockRejectedValueOnce(new Error('base'));
    expect(await countNewFeedback()).toBe(0);
  });
});

describe('conservation et effacement', () => {
  it('coordonnées effacées 90 jours après « traité », 24 mois après réception au plus ; notes et texte restent', async () => {
    db.feedback.updateMany.mockResolvedValueOnce({ count: 5 });
    expect(await purgeFeedbackContacts(NOW)).toBe(5);
    const call = db.feedback.updateMany.mock.calls[0]![0];
    expect(call.where.contactPurgedAt).toBeNull();
    const [byTreated, byAge] = call.where.AND[0].OR;
    expect(byTreated.treatedAt.lt.toISOString()).toBe('2026-09-17T10:00:00.000Z'); // 90 jours avant
    expect(byAge.createdAt.lt.toISOString()).toBe('2024-12-16T10:00:00.000Z'); // 24 mois avant
    expect(call.data).toEqual({ contactEmail: null, contactPhone: null, wantsReply: false, contactPurgedAt: NOW });
  });

  it('l’effacement d’une cliente vide ses retours (coordonnées, prénom, texte, affichage) mais garde les notes', async () => {
    db.feedback.updateMany.mockResolvedValueOnce({ count: 2 });
    expect(await anonymizeFeedbackOfCustomer(db as never, 'cus_1', NOW)).toBe(2);
    const call = db.feedback.updateMany.mock.calls[0]![0];
    expect(call.where).toEqual({ customerId: 'cus_1' });
    expect(call.data).toMatchObject({ firstName: null, message: null, publishConsent: false, isPublished: false, contactEmail: null, contactPhone: null });
    expect(call.data).not.toHaveProperty('siteRating');
  });
});
