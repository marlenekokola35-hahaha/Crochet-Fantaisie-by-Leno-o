import { beforeEach, describe, expect, it, vi } from 'vitest';

const { createContactMessage, resolveSellerWhatsappUrl, consumeRateLimit } = vi.hoisted(() => ({ createContactMessage: vi.fn(), resolveSellerWhatsappUrl: vi.fn(), consumeRateLimit: vi.fn() }));
vi.mock('@/server/services/contact-messages.service', () => ({ createContactMessage, resolveSellerWhatsappUrl }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const IP = '203.0.113.9';
const validBody = (overrides: Record<string, unknown> = {}) => ({
  topic: 'OTHER',
  name: 'Awa Koné',
  replyChannel: 'WHATSAPP',
  dialCode: '225',
  phone: '07 00 00 00 00',
  message: 'Bonjour Leno’o, je souhaite louer la robe « Aria » du 14 au 16 février.',
  consent: true,
  idempotencyKey: KEY,
  companyFax: '',
  source: 'WHATSAPP_BUTTON',
  origin: 'whatsapp_hero',
  ...overrides,
});

async function loadPost(enabled = true) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_WRITE_SHEET_ENABLED', enabled ? '1' : '0');
  return (await import('@/app/api/v1/messages/route')).POST;
}
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': IP, referer: 'http://localhost/robe/aria?utm=1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const call = async (post: Awaited<ReturnType<typeof loadPost>>, req: Request) => {
  const response = await post(req, undefined);
  return { response, json: (await response.json()) as { ok: boolean; data?: any; error?: any } };
};

beforeEach(() => {
  vi.clearAllMocks();
  consumeRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  createContactMessage.mockResolvedValue({ id: 'msg1', duplicate: false });
  resolveSellerWhatsappUrl.mockResolvedValue('https://wa.me/2250700000000?text=Bonjour');
});

describe('POST /api/v1/messages', () => {
  it('201 : enregistre le message, puis renvoie le lien WhatsApp de Leno’o avec le message de la cliente', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(201);
    expect(json).toMatchObject({ ok: true, data: { saved: true, whatsappUrl: 'https://wa.me/2250700000000?text=Bonjour' } });

    const [input, options] = createContactMessage.mock.calls[0]!;
    expect(input.phoneE164).toBe('+2250700000000');
    expect(input).not.toHaveProperty('consent');
    expect(input).not.toHaveProperty('source'); // la provenance n'est pas une donnée de la cliente : elle passe par les options
    expect(options).toEqual({ source: 'WHATSAPP_BUTTON', emailAllowed: true, pagePath: '/robe/aria', context: { origin: 'whatsapp_hero' } });

    const text = resolveSellerWhatsappUrl.mock.calls[0]![0] as string;
    expect(text).toContain('je souhaite louer la robe « Aria »');
    expect(text.endsWith('— Awa Koné')).toBe(true);
  });

  it('le panier est enregistré avec sa provenance ; une provenance inconnue est refusée', async () => {
    const post = await loadPost();
    await call(post, request(validBody({ source: 'CART', origin: 'cart_checkout' })));
    expect(createContactMessage.mock.calls[0]![1]).toMatchObject({ source: 'CART', context: { origin: 'cart_checkout' } });
    const bad = await call(post, request(validBody({ source: 'ADMIN' })));
    expect(bad.response.status).toBe(422);
  });

  it('sans provenance ni identifiant de bouton : bouton WhatsApp par défaut, pas de contexte ; un identifiant invalide est ignoré', async () => {
    const post = await loadPost();
    await call(post, request(validBody({ source: undefined, origin: undefined })));
    expect(createContactMessage.mock.calls[0]![1]).toEqual({ source: 'WHATSAPP_BUTTON', emailAllowed: true, pagePath: '/robe/aria' });
    await call(post, request(validBody({ origin: '<script>alert(1)</script>' })));
    expect(createContactMessage.mock.calls[1]![1]).not.toHaveProperty('context');
  });

  it('plafond journalier d’e-mails atteint : 201 quand même, le message est gardé, seule l’alerte e-mail est sautée', async () => {
    consumeRateLimit
      .mockResolvedValueOnce({ allowed: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ allowed: true, retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 40_000 });
    const post = await loadPost();
    const { response } = await call(post, request(validBody()));
    expect(response.status).toBe(201);
    expect(consumeRateLimit.mock.calls[2]![0]).toBe('contact:global');
    expect(createContactMessage.mock.calls[0]![1]).toMatchObject({ emailAllowed: false });
  });

  it('champ piège rempli sur un message valide : pas de lien (la feuille garde celui du bouton) mais le message est GARDÉ, « suspect », sans alerte', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody({ companyFax: 'AKATech Studio' })));
    expect(response.status).toBe(201);
    expect(json.data).toEqual({ saved: true, whatsappUrl: null });
    expect(createContactMessage).toHaveBeenCalledTimes(1);
    expect(createContactMessage.mock.calls[0]![1]).toMatchObject({ source: 'WHATSAPP_BUTTON', suspect: true, context: { origin: 'whatsapp_hero' } });
    expect(createContactMessage.mock.calls[0]![1]).not.toHaveProperty('emailAllowed');
  });

  it('champ piège rempli sur un corps invalide : faux succès, rien n’est gardé', async () => {
    const post = await loadPost();
    const { response } = await call(post, request({ companyFax: 'x', message: 'x' }));
    expect(response.status).toBe(201);
    expect(createContactMessage).not.toHaveBeenCalled();
  });

  it('422 : un champ à corriger est signalé par son nom, rien n’est enregistré', async () => {
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody({ message: 'Hi' })));
    expect(response.status).toBe(422);
    expect(json.error.fields.message).toBeDefined();
    expect(createContactMessage).not.toHaveBeenCalled();
  });

  it('429 : trop d’envois depuis la même adresse (limites propres à cette route, séparées du formulaire de contact)', async () => {
    consumeRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 300 });
    const post = await loadPost();
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(429);
    expect(json.error.code).toBe('RATE_LIMITED');
    expect(String(consumeRateLimit.mock.calls[0]![0])).toMatch(/^messages:ip:/);
    expect(createContactMessage).not.toHaveBeenCalled();
  });

  it('403 : refuse un envoi venu d’un autre site, avant toute écriture', async () => {
    const post = await loadPost();
    const { response } = await call(post, request(validBody(), { origin: 'https://autre-site.example' }));
    expect(response.status).toBe(403);
    expect(createContactMessage).not.toHaveBeenCalled();
  });

  it('503 : interrupteur coupé (NEXT_PUBLIC_WRITE_SHEET_ENABLED=0), rien n’est enregistré', async () => {
    const post = await loadPost(false);
    const { response } = await call(post, request(validBody()));
    expect(response.status).toBe(503);
    expect(createContactMessage).not.toHaveBeenCalled();
  });

  it('une panne d’enregistrement remonte telle quelle (503) : la feuille propose alors WhatsApp directement', async () => {
    const post = await loadPost(); // d'abord : le chargement remet les modules à zéro, HttpError doit venir du même chargement que la route
    const { HttpError } = await import('@/server/http');
    createContactMessage.mockRejectedValueOnce(new HttpError(503, 'SERVICE_UNAVAILABLE', 'Indisponible.', { retryable: true }));
    const { response, json } = await call(post, request(validBody()));
    expect(response.status).toBe(503);
    expect(json.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(resolveSellerWhatsappUrl).not.toHaveBeenCalled();
  });
});
