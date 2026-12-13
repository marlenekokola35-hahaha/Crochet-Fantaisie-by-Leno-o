import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
  const prisma = {
    newsletterCampaign: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    newsletterDelivery: { findMany: vi.fn(), createMany: vi.fn(), update: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    newsletterSubscriber: { findMany: vi.fn() },
    $transaction: vi.fn(),
  };
  return prisma;
});
const resend = vi.hoisted(() => {
  class EmailSendError extends Error {
    constructor(message: string, readonly retryable: boolean, readonly status: number | null, readonly code: string | null) {
      super(message);
    }
  }
  return { getEmailConfig: vi.fn(), createResendTransport: vi.fn(), EmailSendError, scrubError: (message: string) => message.slice(0, 300) };
});
const audit = vi.hoisted(() => ({ resolveActor: vi.fn(), recordAudit: vi.fn() }));
const subscribers = vi.hoisted(() => ({
  purgeUnconfirmedSubscribers: vi.fn(),
  retryUnsentConfirmations: vi.fn(),
  unsubscribeUrl: (baseUrl: string, token: string) => `${baseUrl}/newsletter/desabonnement?t=${token}`,
}));
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/integrations/resend', () => resend);
vi.mock('@/server/services/rental-audit', () => audit);
vi.mock('@/server/services/newsletter.service', () => subscribers);
vi.mock('@/server/services/catalog.queries', () => ({ getPublicSettings: vi.fn(async () => ({ storeName: 'Crochet Fantaisie' })) }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const service = await import('@/server/services/newsletter-campaign.service');
const { EmailSendError } = resend;

const NOW = new Date('2026-12-12T10:00:00Z');
const BASE = 'https://crochetfantaisie.ci';
const send = vi.fn();
const deps = { now: NOW, baseUrl: BASE, transport: { send }, storeName: 'Crochet Fantaisie' };
const far = Date.now() + 60_000;

const campaign = (overrides: Record<string, unknown> = {}) => ({ id: 'camp_1', subject: 'Nouvelle robe', preheader: null, body: 'Une nouvelle robe est arrivée.', ctaLabel: null, ctaUrl: null, status: 'SENDING', recipientCount: 2, createdAt: NOW, startedAt: NOW, finishedAt: null, ...overrides });
const delivery = (id: string, subscriber: Partial<{ email: string; status: string; unsubscribeToken: string }> = {}, attempts = 0) => ({ id: `del_${id}`, attempts, subscriberId: `sub_${id}`, subscriber: { email: `${id}@exemple.ci`, status: 'CONFIRMED', unsubscribeToken: `TOKEN_${id}`.padEnd(43, 'x'), ...subscriber } });

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  resend.getEmailConfig.mockReturnValue({ apiKey: 're_k', from: 'Crochet Fantaisie <news@crochetfantaisie.ci>' });
  send.mockResolvedValue({ id: 'msg_1' });
  audit.resolveActor.mockResolvedValue('admin_1');
  db.newsletterCampaign.findUnique.mockResolvedValue(campaign());
  db.newsletterDelivery.findMany.mockResolvedValue([]);
  db.newsletterDelivery.count.mockResolvedValue(0);
});

describe('brouillons', () => {
  const input = { subject: 'Nouvelle robe', preheader: null, body: 'Une nouvelle robe est arrivée.', ctaLabel: null, ctaUrl: null };

  it('createCampaign enregistre un brouillon au nom de la propriétaire', async () => {
    db.newsletterCampaign.create.mockResolvedValue({ id: 'camp_9' });
    expect(await service.createCampaign(input, { id: 'admin_1' })).toEqual({ id: 'camp_9' });
    expect(db.newsletterCampaign.create).toHaveBeenCalledWith({ data: { ...input, createdById: 'admin_1' }, select: { id: true } });
  });

  it('un brouillon se modifie et se supprime', async () => {
    db.newsletterCampaign.findUnique.mockResolvedValue({ status: 'DRAFT' });
    await service.updateCampaign('camp_1', input);
    expect(db.newsletterCampaign.update).toHaveBeenCalledWith({ where: { id: 'camp_1' }, data: input });
    await service.deleteCampaign('camp_1');
    expect(db.newsletterCampaign.delete).toHaveBeenCalledWith({ where: { id: 'camp_1' } });
  });

  it('une campagne lancée ne se modifie ni ne se supprime plus (409)', async () => {
    for (const status of ['SENDING', 'SENT']) {
      db.newsletterCampaign.findUnique.mockResolvedValue({ status });
      await expect(service.updateCampaign('camp_1', input)).rejects.toMatchObject({ status: 409 });
      await expect(service.deleteCampaign('camp_1')).rejects.toMatchObject({ status: 409 });
    }
    expect(db.newsletterCampaign.update).not.toHaveBeenCalled();
    expect(db.newsletterCampaign.delete).not.toHaveBeenCalled();
  });

  it('campagne inconnue : 404', async () => {
    db.newsletterCampaign.findUnique.mockResolvedValue(null);
    await expect(service.updateCampaign('x', input)).rejects.toMatchObject({ status: 404 });
  });
});

describe('sendCampaignTest', () => {
  it('envoie UN exemplaire à l’adresse demandée, marqué « Essai », avec un lien de désabonnement sans jeton', async () => {
    await service.sendCampaignTest('camp_1', 'awa@exemple.ci', deps);
    expect(send).toHaveBeenCalledTimes(1);
    const email = send.mock.calls[0]?.[0] as { to: string; subject: string; html: string; headers?: unknown };
    expect(email.to).toBe('awa@exemple.ci');
    expect(email.subject).toBe('[Essai] Nouvelle robe');
    expect(email.html).toContain(`${BASE}/newsletter/desabonnement"`);
    expect(email.html).not.toContain('?t=');
    expect(email.headers).toBeUndefined();
    expect(db.newsletterDelivery.createMany).not.toHaveBeenCalled();
  });

  it('un échec du fournisseur devient une erreur claire (502), sans détail technique', async () => {
    send.mockRejectedValue(new Error('re_cle_secrete invalide'));
    await expect(service.sendCampaignTest('camp_1', 'awa@exemple.ci', deps)).rejects.toMatchObject({ status: 502 });
  });

  it('sans configuration d’e-mail : 503', async () => {
    resend.getEmailConfig.mockReturnValue(null);
    await expect(service.sendCampaignTest('camp_1', 'awa@exemple.ci', deps)).rejects.toMatchObject({ status: 503 });
  });
});

describe('startCampaign — la liste est figée au lancement', () => {
  beforeEach(() => db.newsletterCampaign.findUnique.mockResolvedValue({ status: 'DRAFT', recipientCount: 0 }));

  it('crée une ligne d’envoi par abonnée CONFIRMÉE seulement, passe en « envoi en cours » et journalise', async () => {
    db.newsletterSubscriber.findMany.mockResolvedValue([{ id: 'sub_1' }, { id: 'sub_2' }, { id: 'sub_3' }]);
    expect(await service.startCampaign('camp_1', { id: 'admin_1' }, deps)).toEqual({ recipientCount: 3 });
    expect(db.newsletterSubscriber.findMany).toHaveBeenCalledWith({ where: { status: 'CONFIRMED' }, select: { id: true } });
    expect(db.newsletterDelivery.createMany).toHaveBeenCalledWith({ data: [{ campaignId: 'camp_1', subscriberId: 'sub_1' }, { campaignId: 'camp_1', subscriberId: 'sub_2' }, { campaignId: 'camp_1', subscriberId: 'sub_3' }], skipDuplicates: true });
    expect(db.newsletterCampaign.update).toHaveBeenCalledWith({ where: { id: 'camp_1' }, data: { status: 'SENDING', startedAt: NOW, recipientCount: 3 } });
    expect(audit.recordAudit).toHaveBeenCalledWith(db, 'newsletter.campaign', 'admin_1', { campaignId: 'camp_1', recipients: 3 });
  });

  it('personne à qui envoyer : 409, la campagne reste un brouillon', async () => {
    db.newsletterSubscriber.findMany.mockResolvedValue([]);
    await expect(service.startCampaign('camp_1', null, deps)).rejects.toMatchObject({ status: 409 });
    expect(db.newsletterCampaign.update).not.toHaveBeenCalled();
  });

  it('déjà lancée : relancer ne crée AUCUNE seconde liste', async () => {
    db.newsletterCampaign.findUnique.mockResolvedValue({ status: 'SENDING', recipientCount: 40 });
    expect(await service.startCampaign('camp_1', null, deps)).toEqual({ recipientCount: 40 });
    expect(db.newsletterSubscriber.findMany).not.toHaveBeenCalled();
    expect(db.newsletterDelivery.createMany).not.toHaveBeenCalled();
  });

  it('refuse de lancer si rien ne pourrait partir (pas de configuration d’e-mail)', async () => {
    resend.getEmailConfig.mockReturnValue(null);
    await expect(service.startCampaign('camp_1', null, deps)).rejects.toMatchObject({ status: 503 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe('sendCampaignBatch', () => {
  it('envoie chaque e-mail avec SON lien de désabonnement, les en-têtes RFC 8058 et une clé d’idempotence par abonnée', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a'), delivery('b')]);
    const result = await service.sendCampaignBatch('camp_1', { deadline: far }, deps);

    expect(result).toEqual({ sent: 2, failed: 0, remaining: 0, done: true });
    expect(send).toHaveBeenCalledTimes(2);
    const first = send.mock.calls[0]?.[0] as { to: string; html: string; headers: Record<string, string>; idempotencyKey: string };
    const link = `${BASE}/newsletter/desabonnement?t=${'TOKEN_a'.padEnd(43, 'x')}`;
    expect(first.to).toBe('a@exemple.ci');
    expect(first.html).toContain(`href="${link}"`);
    expect(first.headers).toEqual({ 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
    expect(first.idempotencyKey).toBe('newsletter:camp_1:sub_a');
    // Le lien de la première abonnée n'est jamais dans l'e-mail de la seconde.
    expect((send.mock.calls[1]?.[0] as { html: string }).html).not.toContain('TOKEN_a');

    expect(db.newsletterDelivery.update).toHaveBeenCalledWith({ where: { id: 'del_a' }, data: { status: 'SENT', sentAt: NOW, attempts: 1, lastError: null } });
    // Plus rien à envoyer : la campagne est terminée.
    expect(db.newsletterCampaign.update).toHaveBeenCalledWith({ where: { id: 'camp_1' }, data: { status: 'SENT', finishedAt: NOW } });
  });

  it('ne lit que les envois EN ATTENTE de cette campagne, par lot de 25 (jamais deux fois le même e-mail)', async () => {
    await service.sendCampaignBatch('camp_1', { deadline: far }, deps);
    expect(db.newsletterDelivery.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { campaignId: 'camp_1', status: 'PENDING' }, take: 25 }));
  });

  it('une abonnée DÉSABONNÉE depuis le lancement ne reçoit rien (le désabonnement prime sur la liste figée)', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a', { status: 'UNSUBSCRIBED' }), delivery('b')]);
    const result = await service.sendCampaignBatch('camp_1', { deadline: far }, deps);
    expect(send).toHaveBeenCalledTimes(1);
    expect((send.mock.calls[0]?.[0] as { to: string }).to).toBe('b@exemple.ci');
    expect(db.newsletterDelivery.update).toHaveBeenCalledWith({ where: { id: 'del_a' }, data: { status: 'FAILED', lastError: 'Désabonnée avant l’envoi.' } });
    expect(result).toMatchObject({ sent: 1, failed: 1 });
  });

  it('une panne passagère laisse l’envoi EN ATTENTE (réessayé plus tard) et la campagne reste en cours', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a')]);
    db.newsletterDelivery.count.mockResolvedValue(1);
    send.mockRejectedValue(new EmailSendError('Resend est injoignable.', true, null, 'network'));
    const result = await service.sendCampaignBatch('camp_1', { deadline: far }, deps);
    expect(db.newsletterDelivery.update).toHaveBeenCalledWith({ where: { id: 'del_a' }, data: { status: 'PENDING', attempts: 1, lastError: 'Resend est injoignable.' } });
    expect(result).toEqual({ sent: 0, failed: 0, remaining: 1, done: false });
    expect(db.newsletterCampaign.update).not.toHaveBeenCalled();
  });

  it('une adresse refusée (non réessayable) est abandonnée tout de suite', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a')]);
    send.mockRejectedValue(new EmailSendError('Adresse refusée', false, 422, 'validation_error'));
    const result = await service.sendCampaignBatch('camp_1', { deadline: far }, deps);
    expect(db.newsletterDelivery.update).toHaveBeenCalledWith({ where: { id: 'del_a' }, data: { status: 'FAILED', attempts: 1, lastError: 'Adresse refusée' } });
    expect(result.failed).toBe(1);
  });

  it('au troisième échec passager, l’envoi est abandonné (pas de boucle sans fin)', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a', {}, 2)]);
    send.mockRejectedValue(new EmailSendError('Resend est injoignable.', true, null, 'network'));
    const result = await service.sendCampaignBatch('camp_1', { deadline: far }, deps);
    expect(db.newsletterDelivery.update).toHaveBeenCalledWith({ where: { id: 'del_a' }, data: { status: 'FAILED', attempts: 3, lastError: 'Resend est injoignable.' } });
    expect(result.failed).toBe(1);
  });

  it('s’arrête quand le temps accordé est écoulé : le reste attend le prochain lot', async () => {
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a'), delivery('b')]);
    db.newsletterDelivery.count.mockResolvedValue(2);
    const result = await service.sendCampaignBatch('camp_1', { deadline: Date.now() - 1 }, deps);
    expect(send).not.toHaveBeenCalled();
    expect(result).toEqual({ sent: 0, failed: 0, remaining: 2, done: false });
  });

  it('un brouillon ne s’envoie pas (409) ; une campagne terminée ne fait rien ; une inconnue est introuvable', async () => {
    db.newsletterCampaign.findUnique.mockResolvedValue(campaign({ status: 'DRAFT' }));
    await expect(service.sendCampaignBatch('camp_1', {}, deps)).rejects.toMatchObject({ status: 409 });
    db.newsletterCampaign.findUnique.mockResolvedValue(campaign({ status: 'SENT' }));
    expect(await service.sendCampaignBatch('camp_1', {}, deps)).toEqual({ sent: 0, failed: 0, remaining: 0, done: true });
    expect(send).not.toHaveBeenCalled();
    db.newsletterCampaign.findUnique.mockResolvedValue(null);
    await expect(service.sendCampaignBatch('x', {}, deps)).rejects.toMatchObject({ status: 404 });
  });

  it('sans configuration d’e-mail : 503 (rien n’est marqué envoyé)', async () => {
    resend.getEmailConfig.mockReturnValue(null);
    await expect(service.sendCampaignBatch('camp_1', {}, deps)).rejects.toMatchObject({ status: 503 });
    expect(db.newsletterDelivery.update).not.toHaveBeenCalled();
  });
});

describe('processNewsletterQueue (tâche quotidienne)', () => {
  it('enchaîne les lots jusqu’à la fin d’une campagne', async () => {
    db.newsletterCampaign.findMany.mockResolvedValue([{ id: 'camp_1' }]);
    db.newsletterDelivery.findMany.mockResolvedValueOnce([delivery('a')]).mockResolvedValueOnce([delivery('b')]);
    db.newsletterDelivery.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const result = await service.processNewsletterQueue({ timeBudgetMs: 60_000 }, deps);
    expect(result).toEqual({ campaigns: 1, sent: 2, failed: 0, remaining: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('s’arrête quand un lot n’avance plus (fournisseur en panne) au lieu de boucler', async () => {
    db.newsletterCampaign.findMany.mockResolvedValue([{ id: 'camp_1' }]);
    db.newsletterDelivery.findMany.mockResolvedValue([delivery('a')]);
    db.newsletterDelivery.count.mockResolvedValue(1);
    send.mockRejectedValue(new EmailSendError('Resend est injoignable.', true, null, 'network'));
    const result = await service.processNewsletterQueue({ timeBudgetMs: 60_000 }, deps);
    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ campaigns: 1, sent: 0, failed: 0, remaining: 1 });
  });

  it('sans campagne en cours : ne touche pas à la configuration d’e-mail ni à Resend', async () => {
    db.newsletterCampaign.findMany.mockResolvedValue([]);
    resend.getEmailConfig.mockReturnValue(null);
    expect(await service.processNewsletterQueue({}, deps)).toEqual({ campaigns: 0, sent: 0, failed: 0, remaining: 0 });
  });
});

describe('runNewsletterDailyStep', () => {
  it('purge, renvoie les confirmations, puis poursuit les campagnes, et résume', async () => {
    subscribers.purgeUnconfirmedSubscribers.mockResolvedValue(2);
    subscribers.retryUnsentConfirmations.mockResolvedValue({ attempted: 3, sent: 1 });
    db.newsletterCampaign.findMany.mockResolvedValue([]);
    expect(await service.runNewsletterDailyStep({ timeBudgetMs: 8000, now: NOW }, deps)).toEqual({ purged: 2, confirmationsSent: 1, sent: 0, failed: 0, remaining: 0 });
    expect(subscribers.purgeUnconfirmedSubscribers).toHaveBeenCalledWith(NOW);
  });
});

describe('listCampaigns', () => {
  it('ajoute les compteurs d’envois à chaque campagne', async () => {
    db.newsletterCampaign.findMany.mockResolvedValue([campaign()]);
    db.newsletterDelivery.groupBy.mockResolvedValue([{ campaignId: 'camp_1', status: 'SENT', _count: { _all: 5 } }, { campaignId: 'camp_1', status: 'PENDING', _count: { _all: 2 } }]);
    const [first] = await service.listCampaigns();
    expect(first).toMatchObject({ sentCount: 5, pendingCount: 2, failedCount: 0 });
  });
  it('aucune campagne : aucune requête de comptage', async () => {
    db.newsletterCampaign.findMany.mockResolvedValue([]);
    expect(await service.listCampaigns()).toEqual([]);
    expect(db.newsletterDelivery.groupBy).not.toHaveBeenCalled();
  });
});
