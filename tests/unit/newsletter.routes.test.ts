import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';

const m = vi.hoisted(() => ({
  requireOwnerApi: vi.fn(),
  consumeRateLimit: vi.fn(),
  subscribeToNewsletter: vi.fn(),
  unsubscribeFromNewsletter: vi.fn(),
  listAllSubscribers: vi.fn(),
  subscribersToCsv: vi.fn(),
  createCampaign: vi.fn(),
  updateCampaign: vi.fn(),
  deleteCampaign: vi.fn(),
  sendCampaignTest: vi.fn(),
  startCampaign: vi.fn(),
  sendCampaignBatch: vi.fn(),
}));
vi.mock('@/server/auth/guards', () => ({ requireOwnerApi: m.requireOwnerApi }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit: m.consumeRateLimit }));
vi.mock('@/server/services/newsletter.service', () => ({ subscribeToNewsletter: m.subscribeToNewsletter, unsubscribeFromNewsletter: m.unsubscribeFromNewsletter, listAllSubscribers: m.listAllSubscribers, subscribersToCsv: m.subscribersToCsv }));
vi.mock('@/server/services/newsletter-campaign.service', () => ({ createCampaign: m.createCampaign, updateCampaign: m.updateCampaign, deleteCampaign: m.deleteCampaign, sendCampaignTest: m.sendCampaignTest, startCampaign: m.startCampaign, sendCampaignBatch: m.sendCampaignBatch }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const subscribe = await import('@/app/api/v1/newsletter/route');
const unsubscribe = await import('@/app/api/v1/newsletter/unsubscribe/route');
const campaigns = await import('@/app/api/v1/admin/newsletter/campaigns/route');
const campaign = await import('@/app/api/v1/admin/newsletter/campaigns/[id]/route');
const test = await import('@/app/api/v1/admin/newsletter/campaigns/[id]/test/route');
const send = await import('@/app/api/v1/admin/newsletter/campaigns/[id]/send/route');
const exportRoute = await import('@/app/api/v1/admin/newsletter/export/route');

type Json = { ok: boolean; data?: any; error?: { code: string; message: string; fields?: Record<string, string[]> } };
const json = async (response: Response) => (await response.json()) as Json;
type Handler = (request: Request, context: any) => Promise<Response>;
const call = (handler: Handler, method: string, path: string, body?: unknown, headers: Record<string, string> = {}, context: unknown = { params: { id: 'camp_1' } }) =>
  handler(new Request(`http://localhost${path}`, { method, headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), context);

const TOKEN = 'T'.repeat(43);
const OWNER = { id: 'admin_1', name: 'Léno', email: 'leno@crochetfantaisie.ci', role: 'OWNER' };

beforeEach(() => {
  vi.clearAllMocks();
  m.consumeRateLimit.mockResolvedValue({ allowed: true, count: 1, retryAfterSeconds: 60 });
  m.requireOwnerApi.mockResolvedValue(OWNER);
  m.subscribeToNewsletter.mockResolvedValue(undefined);
  m.unsubscribeFromNewsletter.mockResolvedValue('unsubscribed');
});

describe('POST /api/v1/newsletter (inscription)', () => {
  const VALID = { email: ' Awa@Exemple.CI ', consent: true, source: 'footer' };

  it('202 : inscrit avec l’adresse normalisée', async () => {
    const response = await call(subscribe.POST, 'POST', '/api/v1/newsletter', VALID);
    expect(response.status).toBe(202);
    expect(await json(response)).toEqual({ ok: true, data: { status: 'pending' } });
    expect(m.subscribeToNewsletter).toHaveBeenCalledWith({ email: 'awa@exemple.ci', source: 'footer' });
  });

  it('la réponse est IDENTIQUE quelle que soit la situation de l’adresse (aucun moyen de savoir qui est inscrit)', async () => {
    const first = await json(await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, email: 'nouvelle@exemple.ci' }));
    const second = await json(await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, email: 'deja.inscrite@exemple.ci' }));
    expect(second).toEqual(first);
  });

  it('422 sans consentement : rien n’est enregistré', async () => {
    for (const consent of [false, undefined, 'true', 'on']) {
      const response = await call(subscribe.POST, 'POST', '/api/v1/newsletter', { email: 'a@b.ci', consent });
      expect(response.status).toBe(422);
      expect((await json(response)).error?.fields?.consent?.[0]).toBe('Cochez la case pour vous inscrire.');
    }
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('422 : adresse invalide, champ inconnu (impossible d’imposer un statut)', async () => {
    expect((await call(subscribe.POST, 'POST', '/api/v1/newsletter', { email: 'nimporte', consent: true })).status).toBe(422);
    expect((await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, status: 'CONFIRMED' })).status).toBe(422);
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('champ piège rempli : faux succès, RIEN d’enregistré ni d’envoyé', async () => {
    const response = await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, companyFax: '0102030405' });
    expect(response.status).toBe(202);
    expect(await json(response)).toEqual({ ok: true, data: { status: 'pending' } });
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('champ piège vide : l’inscription se fait normalement', async () => {
    expect((await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, companyFax: '' })).status).toBe(202);
    expect(m.subscribeToNewsletter).toHaveBeenCalledTimes(1);
  });

  it('403 pour une requête venue d’un autre site', async () => {
    expect((await call(subscribe.POST, 'POST', '/api/v1/newsletter', VALID, { origin: 'https://site-pirate.example' })).status).toBe(403);
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('429 quand la limite par IP est atteinte : on ne lit même pas le corps', async () => {
    m.consumeRateLimit.mockResolvedValue({ allowed: false, count: 6, retryAfterSeconds: 120 });
    const response = await call(subscribe.POST, 'POST', '/api/v1/newsletter', VALID);
    expect(response.status).toBe(429);
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('429 quand une même adresse est essayée trop souvent', async () => {
    m.consumeRateLimit.mockResolvedValueOnce({ allowed: true, count: 1, retryAfterSeconds: 60 }).mockResolvedValueOnce({ allowed: false, count: 4, retryAfterSeconds: 3600 });
    expect((await call(subscribe.POST, 'POST', '/api/v1/newsletter', VALID)).status).toBe(429);
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });

  it('les clés de limitation ne contiennent jamais l’adresse ni l’IP en clair', async () => {
    await call(subscribe.POST, 'POST', '/api/v1/newsletter', { ...VALID, email: 'secrete@exemple.ci' }, { 'x-forwarded-for': '203.0.113.9' });
    const keys = m.consumeRateLimit.mock.calls.map((callArgs: unknown[]) => String(callArgs[0]));
    expect(keys).toHaveLength(2);
    for (const key of keys) {
      expect(key).not.toContain('secrete');
      expect(key).not.toContain('203.0.113.9');
    }
  });

  it('un corps qui n’est pas du JSON est refusé', async () => {
    const response = await call(subscribe.POST, 'POST', '/api/v1/newsletter', 'pas du json');
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(m.subscribeToNewsletter).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/newsletter/unsubscribe', () => {
  it('bouton de la page : jeton dans le corps JSON', async () => {
    const response = await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', { token: TOKEN });
    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({ ok: true, data: { result: 'unsubscribed' } });
    expect(m.unsubscribeFromNewsletter).toHaveBeenCalledWith(TOKEN);
  });

  it('bouton de la messagerie (RFC 8058) : jeton dans l’adresse, corps « List-Unsubscribe=One-Click », aucune origine envoyée', async () => {
    const response = await call(unsubscribe.POST, 'POST', `/api/v1/newsletter/unsubscribe?t=${TOKEN}`, 'List-Unsubscribe=One-Click', { 'content-type': 'application/x-www-form-urlencoded' });
    expect(response.status).toBe(200);
    expect(m.unsubscribeFromNewsletter).toHaveBeenCalledWith(TOKEN);
  });

  it('déjà désabonnée : succès (un clic répété ne fait pas d’erreur)', async () => {
    m.unsubscribeFromNewsletter.mockResolvedValue('already');
    const response = await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', { token: TOKEN });
    expect(response.status).toBe(200);
    expect((await json(response)).data.result).toBe('already');
  });

  it('404 pour un jeton inconnu', async () => {
    m.unsubscribeFromNewsletter.mockResolvedValue('invalid');
    expect((await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', { token: TOKEN })).status).toBe(404);
  });

  it('422 pour un jeton de forme inconnue, sans atteindre le service', async () => {
    expect((await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', { token: 'court' })).status).toBe(422);
    expect((await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', {})).status).toBe(422);
    expect(m.unsubscribeFromNewsletter).not.toHaveBeenCalled();
  });

  it('429 quand trop de tentatives viennent de la même IP (on ne peut pas essayer des jetons un à un)', async () => {
    m.consumeRateLimit.mockResolvedValue({ allowed: false, count: 31, retryAfterSeconds: 600 });
    expect((await call(unsubscribe.POST, 'POST', '/api/v1/newsletter/unsubscribe', { token: TOKEN })).status).toBe(429);
    expect(m.unsubscribeFromNewsletter).not.toHaveBeenCalled();
  });
});

describe('back-office : réservé à la propriétaire', () => {
  const validCampaign = { subject: 'Nouvelle robe', body: 'Une nouvelle robe est arrivée.' };
  const notOwner = () => m.requireOwnerApi.mockRejectedValue(new HttpError(403, 'FORBIDDEN', 'Action réservée au compte propriétaire.'));

  it('une employée reçoit 403 sur CHAQUE route, et rien n’est fait', async () => {
    notOwner();
    expect((await call(campaigns.POST, 'POST', '/api/v1/admin/newsletter/campaigns', validCampaign)).status).toBe(403);
    expect((await call(campaign.PUT, 'PUT', '/api/v1/admin/newsletter/campaigns/camp_1', validCampaign)).status).toBe(403);
    expect((await call(campaign.DELETE, 'DELETE', '/api/v1/admin/newsletter/campaigns/camp_1')).status).toBe(403);
    expect((await call(test.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/test', {})).status).toBe(403);
    expect((await call(send.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/send', {})).status).toBe(403);
    expect((await call(exportRoute.GET, 'GET', '/api/v1/admin/newsletter/export')).status).toBe(403);
    expect(m.createCampaign).not.toHaveBeenCalled();
    expect(m.updateCampaign).not.toHaveBeenCalled();
    expect(m.deleteCampaign).not.toHaveBeenCalled();
    expect(m.sendCampaignTest).not.toHaveBeenCalled();
    expect(m.startCampaign).not.toHaveBeenCalled();
    expect(m.listAllSubscribers).not.toHaveBeenCalled();
  });

  it('403 pour une requête venue d’un autre site', async () => {
    expect((await call(send.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/send', {}, { origin: 'https://site-pirate.example' })).status).toBe(403);
    expect(m.startCampaign).not.toHaveBeenCalled();
  });

  it('crée, modifie et supprime un brouillon', async () => {
    m.createCampaign.mockResolvedValue({ id: 'camp_9' });
    const created = await call(campaigns.POST, 'POST', '/api/v1/admin/newsletter/campaigns', validCampaign);
    expect(created.status).toBe(201);
    expect((await json(created)).data).toEqual({ id: 'camp_9' });
    expect(m.createCampaign).toHaveBeenCalledWith({ ...validCampaign, preheader: null, ctaLabel: null, ctaUrl: null }, OWNER);
    expect((await call(campaign.PUT, 'PUT', '/api/v1/admin/newsletter/campaigns/camp_1', validCampaign)).status).toBe(200);
    expect(m.updateCampaign).toHaveBeenCalledWith('camp_1', expect.objectContaining(validCampaign));
    expect((await call(campaign.DELETE, 'DELETE', '/api/v1/admin/newsletter/campaigns/camp_1')).status).toBe(200);
    expect(m.deleteCampaign).toHaveBeenCalledWith('camp_1');
  });

  it('422 : lien de bouton dangereux, ou objet manquant', async () => {
    const dangerous = await call(campaigns.POST, 'POST', '/api/v1/admin/newsletter/campaigns', { ...validCampaign, ctaLabel: 'Voir', ctaUrl: 'javascript:alert(1)' });
    expect(dangerous.status).toBe(422);
    expect((await json(dangerous)).error?.fields?.ctaUrl).toBeDefined();
    expect((await call(campaigns.POST, 'POST', '/api/v1/admin/newsletter/campaigns', { body: validCampaign.body })).status).toBe(422);
    expect(m.createCampaign).not.toHaveBeenCalled();
  });

  it('l’essai part à l’adresse du compte connecté, jamais à une adresse envoyée par le navigateur', async () => {
    const response = await call(test.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/test', { to: 'autre@exemple.ci' });
    expect(response.status).toBe(200);
    expect(m.sendCampaignTest).toHaveBeenCalledWith('camp_1', 'leno@crochetfantaisie.ci');
    expect((await json(response)).data).toEqual({ sentTo: 'leno@crochetfantaisie.ci' });
  });

  it('429 quand trop d’essais', async () => {
    m.consumeRateLimit.mockResolvedValue({ allowed: false, count: 11, retryAfterSeconds: 300 });
    expect((await call(test.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/test', {})).status).toBe(429);
    expect(m.sendCampaignTest).not.toHaveBeenCalled();
  });

  it('l’envoi lance la campagne puis envoie UN lot et rend l’avancement', async () => {
    m.startCampaign.mockResolvedValue({ recipientCount: 40 });
    m.sendCampaignBatch.mockResolvedValue({ sent: 25, failed: 0, remaining: 15, done: false });
    const response = await call(send.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/send', {});
    expect(response.status).toBe(200);
    expect((await json(response)).data).toEqual({ recipientCount: 40, sent: 25, failed: 0, remaining: 15, done: false });
    expect(m.startCampaign).toHaveBeenCalledWith('camp_1', OWNER);
    expect(m.sendCampaignBatch).toHaveBeenCalledWith('camp_1');
  });

  it('si le lancement est refusé (aucune abonnée), aucun lot n’est envoyé', async () => {
    m.startCampaign.mockRejectedValue(new HttpError(409, 'CONFLICT', 'Aucune abonnée confirmée pour l’instant.'));
    expect((await call(send.POST, 'POST', '/api/v1/admin/newsletter/campaigns/camp_1/send', {})).status).toBe(409);
    expect(m.sendCampaignBatch).not.toHaveBeenCalled();
  });

  it('l’export est un fichier CSV, jamais mis en cache', async () => {
    m.listAllSubscribers.mockResolvedValue([]);
    m.subscribersToCsv.mockReturnValue('\uFEFF"E-mail"\r\n');
    const response = await call(exportRoute.GET, 'GET', '/api/v1/admin/newsletter/export');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="newsletter-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});
