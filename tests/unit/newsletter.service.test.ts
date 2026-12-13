import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashToken } from '@/server/auth/tokens';
import { NEWSLETTER_CONFIRMATION_COOLDOWN_MS, NEWSLETTER_CONSENT_TEXT } from '@/lib/constants/newsletter';

const db = vi.hoisted(() => ({
  newsletterSubscriber: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn(), count: vi.fn() },
}));
const resend = vi.hoisted(() => ({ getEmailConfig: vi.fn(), createResendTransport: vi.fn() }));
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/integrations/resend', () => resend);
vi.mock('@/server/services/catalog.queries', () => ({ getPublicSettings: vi.fn(async () => ({ storeName: 'Crochet Fantaisie' })) }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const service = await import('@/server/services/newsletter.service');

const NOW = new Date('2026-12-12T10:00:00Z');
const BASE = 'https://crochetfantaisie.ci';
const send = vi.fn();
const transport = { send };
const deps = { now: NOW, baseUrl: BASE, transport, storeName: 'Crochet Fantaisie' };

/** Jeton contenu dans le lien du message de confirmation envoyé. */
const tokenSent = (): string => {
  const html = (send.mock.calls[0]?.[0] as { html: string }).html;
  const match = /confirmation\?t=([A-Za-z0-9_-]{43})/.exec(html);
  if (!match?.[1]) throw new Error('aucun lien de confirmation');
  return match[1];
};

beforeEach(() => {
  vi.clearAllMocks();
  resend.getEmailConfig.mockReturnValue({ apiKey: 're_k', from: 'Crochet Fantaisie <news@crochetfantaisie.ci>' });
  send.mockResolvedValue({ id: 'msg_1' });
  db.newsletterSubscriber.findUnique.mockResolvedValue(null);
  db.newsletterSubscriber.create.mockResolvedValue({ id: 'sub_1', email: 'awa@exemple.ci', status: 'PENDING', confirmationSentAt: null });
});

describe('subscribeToNewsletter — adresse inconnue', () => {
  it('crée l’inscription EN ATTENTE avec la preuve du consentement, puis envoie le lien de confirmation', async () => {
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);

    const created = db.newsletterSubscriber.create.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(created.data).toMatchObject({ email: 'awa@exemple.ci', status: 'PENDING', consentAt: NOW, consentText: NEWSLETTER_CONSENT_TEXT, consentSource: 'footer' });
    expect(String(created.data.unsubscribeToken)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // Aucune abonnée confirmée tant que le lien n'a pas été cliqué.
    expect(created.data.status).not.toBe('CONFIRMED');

    expect(send).toHaveBeenCalledTimes(1);
    const email = send.mock.calls[0]?.[0] as { to: string; from: string; subject: string; idempotencyKey: string };
    expect(email.to).toBe('awa@exemple.ci');
    expect(email.from).toBe('Crochet Fantaisie <news@crochetfantaisie.ci>');
    expect(email.subject).toContain('Confirmez votre inscription');

    // Seul le CONDENSAT du jeton est gardé ; le jeton lui-même n'est que dans l'e-mail.
    const stored = db.newsletterSubscriber.update.mock.calls.map((call: unknown[]) => (call[0] as { data: Record<string, unknown> }).data);
    expect(stored[0]).toEqual({ confirmTokenHash: hashToken(tokenSent()) });
    expect(JSON.stringify(stored)).not.toContain(tokenSent());
    expect(stored[1]).toEqual({ confirmationSentAt: NOW });
  });

  it('le lien de confirmation pointe vers la page de confirmation du site', async () => {
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    expect((send.mock.calls[0]?.[0] as { html: string }).html).toContain(`${BASE}/newsletter/confirmation?t=`);
  });
});

describe('subscribeToNewsletter — adresse connue', () => {
  it('déjà CONFIRMÉE : rien n’est modifié, aucun e-mail (on ne dérange pas, on ne révèle rien)', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', email: 'awa@exemple.ci', status: 'CONFIRMED', confirmationSentAt: NOW });
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    expect(db.newsletterSubscriber.create).not.toHaveBeenCalled();
    expect(db.newsletterSubscriber.update).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('EN ATTENTE depuis moins de 10 minutes : pas de nouveau message (on ne peut pas inonder une boîte)', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', email: 'awa@exemple.ci', status: 'PENDING', confirmationSentAt: new Date(NOW.getTime() - NEWSLETTER_CONFIRMATION_COOLDOWN_MS + 60_000) });
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    expect(send).not.toHaveBeenCalled();
  });

  it('EN ATTENTE depuis plus de 10 minutes : nouveau message, avec un nouveau jeton', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', email: 'awa@exemple.ci', status: 'PENDING', confirmationSentAt: new Date(NOW.getTime() - NEWSLETTER_CONFIRMATION_COOLDOWN_MS - 1000) });
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    expect(send).toHaveBeenCalledTimes(1);
    expect(db.newsletterSubscriber.create).not.toHaveBeenCalled();
  });

  it('DÉSABONNÉE qui se réinscrit : nouveau consentement enregistré, retour en attente, nouveau message', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', email: 'awa@exemple.ci', status: 'UNSUBSCRIBED', confirmationSentAt: null });
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    const first = db.newsletterSubscriber.update.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(first.data).toMatchObject({ status: 'PENDING', unsubscribedAt: null, confirmedAt: null, confirmTokenHash: null, consentAt: NOW, consentText: NEWSLETTER_CONSENT_TEXT });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('deux envois simultanés : l’unicité de la base tranche, la ligne existante est reprise', async () => {
    db.newsletterSubscriber.create.mockRejectedValue(Object.assign(new Error('Unique constraint'), { code: 'P2002' }));
    db.newsletterSubscriber.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'sub_1', email: 'awa@exemple.ci', status: 'PENDING', confirmationSentAt: null });
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('une autre erreur de la base remonte (jamais avalée)', async () => {
    db.newsletterSubscriber.create.mockRejectedValue(new Error('connexion perdue'));
    await expect(service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps)).rejects.toThrow('connexion perdue');
  });
});

describe('subscribeToNewsletter — envoi impossible', () => {
  it('sans configuration e-mail : l’inscription reste en attente, rien n’est marqué envoyé, aucune erreur', async () => {
    resend.getEmailConfig.mockReturnValue(null);
    await expect(service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps)).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    expect(db.newsletterSubscriber.update).not.toHaveBeenCalled();
  });

  it('sans adresse de site : pas de lien possible, donc aucun envoi', async () => {
    await service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, { ...deps, baseUrl: null });
    expect(send).not.toHaveBeenCalled();
  });

  it('un échec du fournisseur ne fait pas échouer l’inscription et ne marque pas le message comme envoyé', async () => {
    send.mockRejectedValue(new Error('Resend est injoignable.'));
    await expect(service.subscribeToNewsletter({ email: 'awa@exemple.ci', source: 'footer' }, deps)).resolves.toBeUndefined();
    const updates = db.newsletterSubscriber.update.mock.calls.map((call: unknown[]) => (call[0] as { data: Record<string, unknown> }).data);
    expect(updates.some((data: Record<string, unknown>) => 'confirmationSentAt' in data)).toBe(false);
  });
});

describe('confirmNewsletterSubscription', () => {
  const token = 'A'.repeat(43);

  it('un jeton de forme inconnue n’atteint jamais la base', async () => {
    for (const bad of ['', 'x', "' OR 1=1 --", 'A'.repeat(44)]) expect(await service.confirmNewsletterSubscription(bad, NOW)).toBe('invalid');
    expect(db.newsletterSubscriber.findUnique).not.toHaveBeenCalled();
  });

  it('cherche par le CONDENSAT du jeton, jamais par le jeton', async () => {
    await service.confirmNewsletterSubscription(token, NOW);
    expect(db.newsletterSubscriber.findUnique).toHaveBeenCalledWith({ where: { confirmTokenHash: hashToken(token) }, select: { id: true, status: true } });
  });

  it('jeton inconnu : invalide', async () => {
    expect(await service.confirmNewsletterSubscription(token, NOW)).toBe('invalid');
  });

  it('EN ATTENTE : devient CONFIRMÉE avec la date', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', status: 'PENDING' });
    expect(await service.confirmNewsletterSubscription(token, NOW)).toBe('confirmed');
    expect(db.newsletterSubscriber.update).toHaveBeenCalledWith({ where: { id: 'sub_1' }, data: { status: 'CONFIRMED', confirmedAt: NOW } });
  });

  it('un deuxième clic dit « déjà confirmée » sans rien modifier', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', status: 'CONFIRMED' });
    expect(await service.confirmNewsletterSubscription(token, NOW)).toBe('already');
    expect(db.newsletterSubscriber.update).not.toHaveBeenCalled();
  });

  it('une désabonnée ne peut pas être réinscrite par un ancien lien de confirmation', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', status: 'UNSUBSCRIBED' });
    expect(await service.confirmNewsletterSubscription(token, NOW)).toBe('invalid');
    expect(db.newsletterSubscriber.update).not.toHaveBeenCalled();
  });
});

describe('unsubscribeFromNewsletter', () => {
  const token = 'B'.repeat(43);

  it('jeton de forme inconnue : invalide, sans toucher la base', async () => {
    expect(await service.unsubscribeFromNewsletter('court', NOW)).toBe('invalid');
    expect(db.newsletterSubscriber.findUnique).not.toHaveBeenCalled();
  });

  it('jeton inconnu : invalide', async () => {
    expect(await service.unsubscribeFromNewsletter(token, NOW)).toBe('invalid');
  });

  it('CONFIRMÉE ou EN ATTENTE : désabonnée, date enregistrée, jeton de confirmation effacé', async () => {
    for (const status of ['CONFIRMED', 'PENDING']) {
      db.newsletterSubscriber.update.mockClear();
      db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', status });
      expect(await service.unsubscribeFromNewsletter(token, NOW)).toBe('unsubscribed');
      expect(db.newsletterSubscriber.update).toHaveBeenCalledWith({ where: { id: 'sub_1' }, data: { status: 'UNSUBSCRIBED', unsubscribedAt: NOW, confirmTokenHash: null } });
    }
  });

  it('déjà désabonnée : succès sans rien modifier (un clic répété ne fait pas d’erreur)', async () => {
    db.newsletterSubscriber.findUnique.mockResolvedValue({ id: 'sub_1', status: 'UNSUBSCRIBED' });
    expect(await service.unsubscribeFromNewsletter(token, NOW)).toBe('already');
    expect(db.newsletterSubscriber.update).not.toHaveBeenCalled();
  });
});

describe('tâche quotidienne', () => {
  it('purge les inscriptions jamais confirmées après 7 jours, et seulement celles-là', async () => {
    db.newsletterSubscriber.deleteMany.mockResolvedValue({ count: 4 });
    expect(await service.purgeUnconfirmedSubscribers(NOW)).toBe(4);
    expect(db.newsletterSubscriber.deleteMany).toHaveBeenCalledWith({ where: { status: 'PENDING', createdAt: { lt: new Date('2026-12-05T10:00:00Z') } } });
  });

  it('renvoie les confirmations jamais parties (48 h), avec un nouveau jeton à chaque fois', async () => {
    db.newsletterSubscriber.findMany.mockResolvedValue([{ id: 'sub_1', email: 'a@b.ci' }, { id: 'sub_2', email: 'c@d.ci' }]);
    const result = await service.retryUnsentConfirmations(deps);
    expect(result).toEqual({ attempted: 2, sent: 2 });
    expect(db.newsletterSubscriber.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'PENDING', confirmationSentAt: null, createdAt: { gte: new Date('2026-12-10T10:00:00Z') } } }));
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe('subscribersToCsv', () => {
  const row = (email: string) => ({ id: 'x', email, status: 'CONFIRMED' as const, consentAt: new Date('2026-12-01T00:00:00Z'), confirmedAt: new Date('2026-12-02T00:00:00Z'), unsubscribedAt: null });
  it('entête, BOM pour Excel, dates au jour', () => {
    const csv = service.subscribersToCsv([row('awa@exemple.ci')]);
    expect(csv.startsWith('\uFEFF"E-mail";"Statut"')).toBe(true);
    expect(csv).toContain('"awa@exemple.ci";"Confirmée";"2026-12-01";"2026-12-02";""');
  });
  it('neutralise une adresse qui commencerait comme une formule', () => {
    expect(service.subscribersToCsv([row('=cmd|calc@x.ci')])).toContain('"\'=cmd|calc@x.ci"');
  });
});
