import { beforeEach, describe, expect, it, vi } from 'vitest';

const { sendContactMessage, consumeRateLimit } = vi.hoisted(() => ({ sendContactMessage: vi.fn(), consumeRateLimit: vi.fn() }));
vi.mock('@/server/services/contact.service', () => ({ sendContactMessage }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const IP = '203.0.113.9';
const validBody = (overrides: Record<string, unknown> = {}) => ({
  topic: 'PRODUCT',
  name: 'Awa Koné',
  replyChannel: 'WHATSAPP',
  dialCode: '225',
  phone: '07 00 00 00 00',
  message: 'Bonjour, ce soin convient-il aux cheveux très secs ?',
  consent: true,
  idempotencyKey: KEY,
  companyFax: '',
  ...overrides,
});

async function loadPost(enabled = true) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_CONTACT_FORM_ENABLED', enabled ? '1' : '0');
  return (await import('@/app/api/v1/contact/route')).POST;
}
const request = (body: unknown) =>
  new Request('http://localhost/api/v1/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': IP },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const call = async (post: Awaited<ReturnType<typeof loadPost>>, req: Request) => {
  const response = await post(req, undefined);
  return { response, json: (await response.json()) as { ok: boolean; data?: any; error?: any } };
};

beforeEach(() => {
  vi.clearAllMocks();
  consumeRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  sendContactMessage.mockResolvedValue(undefined);
});

describe('POST /api/v1/contact', () => {
  it('201 : valide le message puis le transmet à la vendeuse', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(201);
    expect(json).toMatchObject({ ok: true, data: { sent: true } });
    const input = sendContactMessage.mock.calls[0]![0];
    expect(input.phoneE164).toBe('+2250700000000');
    expect(input.topic).toBe('PRODUCT');
    expect(input).not.toHaveProperty('consent');
  });

  it('422 : un champ à corriger est signalé par son nom, rien n’est envoyé', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody({ topic: 'ORDER' })));
    expect(response.status).toBe(422);
    expect(json.error.fields.orderReference).toBeDefined();
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('champ piège rempli sur un message VALIDE (remplissage automatique du navigateur) : le visiteur voit « envoyé » et le message est GARDÉ, marqué « suspect »', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody({ companyFax: 'AKATech Studio' })));
    expect(response.status).toBe(201);
    expect(json.data.sent).toBe(true);
    expect(sendContactMessage).toHaveBeenCalledTimes(1);
    expect(sendContactMessage.mock.calls[0]![1]).toMatchObject({ suspect: true });
    // Pas de compteur de limite par contact ni de plafond d'e-mails consommé : un message suspect ne coûte rien à Leno'o.
    expect(consumeRateLimit).toHaveBeenCalledTimes(1);
  });

  it('champ piège rempli sur un corps invalide (robot qui remplit tout) : faux succès, rien n’est gardé', async () => {
    const post = await loadPost();
    const { response } = await call(post, request({ companyFax: 'http://spam.example', message: 'x' }));
    expect(response.status).toBe(201);
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('champ piège rempli : même si l’enregistrement échoue, la réponse reste un faux succès (un robot n’apprend rien)', async () => {
    sendContactMessage.mockRejectedValueOnce(new Error('base'));
    const post = await loadPost();
    const { response } = await call(post, request(validBody({ companyFax: 'x' })));
    expect(response.status).toBe(201);
  });

  it('429 : trop de messages depuis la même adresse', async () => {
    consumeRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 120 });
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(429);
    expect(json.error.code).toBe('RATE_LIMITED');
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('429 : trop de messages pour le même contact (deuxième limite)', async () => {
    consumeRateLimit.mockResolvedValueOnce({ allowed: true, retryAfterSeconds: 0 }).mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 3000 });
    const post = await loadPost();
    const { response } = await call(post, request(validBody()));
    expect(response.status).toBe(429);
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('plafond journalier d’e-mails atteint : 201, le message est quand même enregistré, seule l’alerte e-mail est sautée', async () => {
    consumeRateLimit
      .mockResolvedValueOnce({ allowed: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ allowed: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 40_000 });
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(201);
    expect(json.data.sent).toBe(true);
    expect(consumeRateLimit.mock.calls[2]![0]).toBe('contact:global');
    expect(sendContactMessage).toHaveBeenCalledTimes(1);
    expect(sendContactMessage.mock.calls[0]![1]).toMatchObject({ emailAllowed: false });
  });

  it('sous le plafond : l’alerte e-mail est autorisée, et la page d’origine (en-tête Referer) est transmise sans paramètre', async () => {
    const post = await loadPost();
    const withReferer = new Request('http://localhost/api/v1/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': IP, referer: 'http://localhost/contact?utm=1' },
      body: JSON.stringify(validBody()),
    });
    await call(post, withReferer);
    expect(sendContactMessage.mock.calls[0]![1]).toEqual({ emailAllowed: true, pagePath: '/contact' });
  });

  it('le plafond journalier ne compte que les messages valides : champ piège et saisie refusée ne l’usent pas', async () => {
    const post = await loadPost();
    await call(post, request(validBody({ companyFax: 'http://spam.example' })));
    await call(post, request(validBody({ message: '' })));
    const keys = consumeRateLimit.mock.calls.map((callArgs) => String(callArgs[0]));
    expect(keys).toHaveLength(2); // une limite par adresse IP pour chacune des deux requêtes, rien d'autre
    expect(keys.every((key) => key.startsWith('contact:ip:'))).toBe(true);
    await call(post, request(validBody()));
    expect(consumeRateLimit.mock.calls.map((callArgs) => String(callArgs[0])).filter((key) => key === 'contact:global')).toHaveLength(1);
  });

  it('une requête venue d’un autre site est refusée avant tout envoi', async () => {
    const post = await loadPost();
    const foreign = new Request('http://localhost/api/v1/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://autre-site.example', host: 'localhost', 'x-forwarded-for': IP },
      body: JSON.stringify(validBody()),
    });
    const { response, json } = await call(post, foreign);
    expect(response.status).toBe(403);
    expect(json.error.code).toBe('INVALID_ORIGIN');
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('503 : formulaire désactivé par l’interrupteur', async () => {
    const post = await loadPost(false);
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(503);
    expect(json.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it('une corps qui n’est pas du JSON est refusé proprement', async () => {
    const post = await loadPost();
    const { response } = await call(post, request('pas du json'));
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(sendContactMessage).not.toHaveBeenCalled();
  });
});
