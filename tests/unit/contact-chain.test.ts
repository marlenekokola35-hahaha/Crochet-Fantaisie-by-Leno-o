import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMinimalContactPayload } from '@/lib/contact-minimal';

// Chaîne COMPLÈTE du formulaire d'accueil : route réelle + service réel + schéma réel ; seules la base, le journal et la boîte d'envoi sont simulés.
// Garde-fou contre le défaut du 18 déc. 2026 : un message saisi par une vraie cliente doit TOUJOURS finir dans l'onglet « Messages ».
const { db, sendMessageAlertNow } = vi.hoisted(() => ({
  db: { contactMessage: { create: vi.fn(), findUnique: vi.fn() }, storeSettings: { findUnique: vi.fn() }, emailNotification: { create: vi.fn() } },
  sendMessageAlertNow: vi.fn(),
}));
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })) }));
vi.mock('@/server/services/notifications.service', () => ({ sendMessageAlertNow }));

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const typed = { name: 'Awa Koné', contact: '07 00 00 00 00', message: 'Bonjour, je voudrais une robe pour un mariage.', consent: true };

async function send(companyFax: string, key = KEY) {
  const { POST } = await import('@/app/api/v1/contact/route');
  const payload = buildMinimalContactPayload({ ...typed, companyFax }, key);
  const response = await POST(new Request('http://localhost/api/v1/contact', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.5', referer: 'http://localhost/#contact' }, body: JSON.stringify(payload) }), undefined);
  return { status: response.status, json: (await response.json()) as { data?: { sent: boolean } } };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.contactMessage.create.mockResolvedValue({ id: 'msg1' });
  db.storeSettings.findUnique.mockResolvedValue({ notificationEmail: 'leno@example.com' });
  db.emailNotification.create.mockResolvedValue({ id: 'mail1' });
  sendMessageAlertNow.mockResolvedValue(null);
});

describe('formulaire d’accueil → onglet Messages', () => {
  it('un message normal est enregistré « Nouveau » (pastille) et son alerte e-mail est mise en file', async () => {
    const { status, json } = await send('');
    expect(status).toBe(201);
    expect(json.data?.sent).toBe(true);
    expect(db.contactMessage.create).toHaveBeenCalledTimes(1);
    const data = db.contactMessage.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ source: 'CONTACT_FORM', name: 'Awa Koné', phoneE164: '+2250700000000', message: 'Bonjour, je voudrais une robe pour un mariage.', pagePath: '/' });
    expect(data).not.toHaveProperty('status'); // « Nouveau » par défaut : compté par la pastille
    expect(db.emailNotification.create).toHaveBeenCalledTimes(1);
  });

  it('LE DÉFAUT : le navigateur remplit tout seul le champ piège (nom d’entreprise…) — le message n’est plus perdu', async () => {
    const { status, json } = await send('AKATech Studio', '1b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11');
    expect(status).toBe(201);
    expect(json.data?.sent).toBe(true); // le visiteur voit « envoyé »
    expect(db.contactMessage.create).toHaveBeenCalledTimes(1); // et le message est bien gardé
    const data = db.contactMessage.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ status: 'DONE', internalNote: expect.stringContaining('Suspect'), name: 'Awa Koné' });
    expect(db.emailNotification.create).not.toHaveBeenCalled(); // pas d'alerte, pas de pastille
  });
});
