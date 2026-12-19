import { beforeEach, describe, expect, it, vi } from 'vitest';

const { submitFeedback, sendFeedbackAlertNow, consumeRateLimit } = vi.hoisted(() => ({ submitFeedback: vi.fn(), sendFeedbackAlertNow: vi.fn(), consumeRateLimit: vi.fn() }));
vi.mock('@/server/services/feedback.service', () => ({ submitFeedback }));
vi.mock('@/server/services/notifications.service', () => ({ sendFeedbackAlertNow }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const body = (overrides: Record<string, unknown> = {}) => ({ siteRating: 4, serviceRating: 5, topics: ['PRICES'], message: 'Très belle robe', idempotencyKey: KEY, companyFax: '', ...overrides });

async function loadPost(enabled = true) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_FEEDBACK_ENABLED', enabled ? '1' : '0');
  return (await import('@/app/api/v1/feedback/route')).POST;
}
const request = (payload: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/v1/feedback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7', ...headers }, body: JSON.stringify(payload) });
const call = async (post: Awaited<ReturnType<typeof loadPost>>, req: Request) => {
  const response = await post(req, undefined);
  return { response, json: (await response.json()) as { ok: boolean; data?: any; error?: any } };
};

beforeEach(() => {
  vi.clearAllMocks();
  consumeRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  submitFeedback.mockResolvedValue({ id: 'fb_12345678', duplicate: false });
  sendFeedbackAlertNow.mockResolvedValue(null);
});

describe('POST /api/v1/feedback', () => {
  it('201 : enregistre, tente l’alerte tout de suite, et ne dit rien de plus (jamais si la référence existait)', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(body({ reservationReference: 'LOC-7K3M9QXP' })));
    expect(response.status).toBe(201);
    expect(json).toEqual({ ok: true, data: { saved: true } });
    expect(submitFeedback.mock.calls[0]![0]).toMatchObject({ siteRating: 4, serviceRating: 5, reservationReference: 'LOC-7K3M9QXP' });
    expect(sendFeedbackAlertNow).toHaveBeenCalledWith('feedback:fb_12345678');
  });

  it('un double envoi (même clé) répond pareil, sans nouvelle alerte', async () => {
    submitFeedback.mockResolvedValueOnce({ id: null, duplicate: true });
    const post = await loadPost();
    const { response } = await call(post, request(body()));
    expect(response.status).toBe(201);
    expect(sendFeedbackAlertNow).not.toHaveBeenCalled();
  });

  it('champ piège rempli : faux succès, rien d’enregistré', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(body({ companyFax: 'spam' })));
    expect(response.status).toBe(201);
    expect(json.data).toEqual({ saved: true });
    expect(submitFeedback).not.toHaveBeenCalled();
  });

  it('422 : un champ à corriger est signalé par son nom', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(body({ siteRating: 9 })));
    expect(response.status).toBe(422);
    expect(json.error.fields.siteRating).toBeDefined();
    expect(submitFeedback).not.toHaveBeenCalled();
  });

  it('429 : limite par appareil atteinte (empreinte de l’adresse, jamais l’adresse), avec le message des avis', async () => {
    consumeRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 1800 });
    const post = await loadPost();
    const { response, json } = await call(post, request(body()));
    expect(response.status).toBe(429);
    expect(json.error.message).toContain('Trop d’avis');
    const key = String(consumeRateLimit.mock.calls[0]![0]);
    expect(key).toMatch(/^feedback:ip:/);
    expect(key).not.toContain('203.0.113.7');
    expect(submitFeedback).not.toHaveBeenCalled();
  });

  it('403 depuis un autre site ; 503 quand les avis sont coupés', async () => {
    const post = await loadPost();
    expect((await call(post, request(body(), { origin: 'https://autre.example' }))).response.status).toBe(403);
    const off = await loadPost(false);
    expect((await call(off, request(body()))).response.status).toBe(503);
    expect(submitFeedback).not.toHaveBeenCalled();
  });
});
