import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmailTransport, OutgoingEmail } from '@/server/integrations/resend';

// Alerte « nouveau message » (type CONTACT_MESSAGE_SELLER) dans la boîte d'envoi : le message est retrouvé par la clé `message:<id>`.
// Base, Resend et journaux sont simulés.
const { prismaMock, getEmailConfig } = vi.hoisted(() => ({
  prismaMock: { emailNotification: { findMany: vi.fn(), updateMany: vi.fn() }, storeSettings: { findUnique: vi.fn() }, contactMessage: { findUnique: vi.fn() } },
  getEmailConfig: vi.fn(),
}));
vi.mock('@/server/db', () => ({ prisma: prismaMock }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));
vi.mock('@/server/services/receipt-pdf.service', () => ({ loadOrderDocument: vi.fn() }));
vi.mock('@/server/integrations/resend', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/server/integrations/resend')>()), getEmailConfig }));

const { processOutbox, sendMessageAlertNow } = await import('@/server/services/notifications.service');

const NOW = new Date('2026-12-15T10:00:00.000Z');
const CONFIG = { apiKey: 're_test', from: 'By Leno’o <contact@leno.example>' };
const KEY = 'message:msg1';

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'mail_1',
  type: 'CONTACT_MESSAGE_SELLER',
  toEmail: 'leno@example.com',
  dedupeKey: KEY,
  status: 'PENDING',
  attempts: 0,
  nextAttemptAt: new Date('2026-12-15T09:00:00.000Z'),
  orderId: null,
  reservationId: null,
  ...overrides,
});
const message = (overrides: Record<string, unknown> = {}) => ({
  id: 'msg1',
  idempotencyKey: '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11',
  source: 'CONTACT_FORM',
  topic: 'PRODUCT',
  name: 'Awa Koné',
  replyChannel: 'EMAIL',
  phoneE164: null,
  email: 'awa@example.com',
  orderReference: null,
  message: 'La robe Aria est-elle disponible ?',
  pagePath: '/contact',
  context: null,
  contactPurgedAt: null,
  createdAt: new Date('2026-12-15T08:30:00.000Z'),
  ...overrides,
});
const transportReturning = (id = 'msg_1') => {
  const send = vi.fn(async (_email: OutgoingEmail) => ({ id }));
  return { send } satisfies EmailTransport & { send: typeof send };
};
const settleOf = () => prismaMock.emailNotification.updateMany.mock.calls[1]![0] as { data: Record<string, any> };

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://leno.example');
  getEmailConfig.mockReturnValue(CONFIG);
  prismaMock.emailNotification.findMany.mockResolvedValue([row()]);
  prismaMock.emailNotification.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.storeSettings.findUnique.mockResolvedValue({ storeName: 'By Leno’o' });
  prismaMock.contactMessage.findUnique.mockResolvedValue(message());
});

describe('processOutbox — alerte « nouveau message »', () => {
  it('envoie l’e-mail à la vendeuse, avec le bouton vers la fiche du message et la réponse directe à la cliente', async () => {
    const transport = transportReturning('msg_9');
    const summary = await processOutbox({ now: () => NOW, transport });
    expect(summary).toMatchObject({ configured: true, claimed: 1, sent: 1, failed: 0 });

    const sent = transport.send.mock.calls[0]![0];
    expect(sent.from).toBe(CONFIG.from);
    expect(sent.to).toBe('leno@example.com');
    expect(sent.replyTo).toBe('awa@example.com');
    expect(sent.subject).toBe('Nouveau message : Une question sur une robe — Awa Koné');
    expect(sent.html).toContain('https://leno.example/admin/messages/msg1');
    expect(sent.html).toContain('La robe Aria est-elle disponible ?');
    expect(sent.idempotencyKey).toBe(`${KEY}:a1`);
    expect(sent.attachments).toBeUndefined();
    expect(prismaMock.contactMessage.findUnique).toHaveBeenCalledWith({ where: { id: 'msg1' } });
    expect(settleOf().data).toMatchObject({ status: 'SENT', providerMessageId: 'msg_9' });
  });

  it('réponse souhaitée sur WhatsApp : pas de replyTo, mais le lien WhatsApp de la cliente', async () => {
    prismaMock.contactMessage.findUnique.mockResolvedValue(message({ replyChannel: 'WHATSAPP', phoneE164: '+2250700000000', email: null }));
    const transport = transportReturning();
    await processOutbox({ now: () => NOW, transport });
    const sent = transport.send.mock.calls[0]![0];
    expect(sent.replyTo).toBeUndefined();
    expect(sent.html).toContain('https://wa.me/2250700000000');
  });

  it('un message venu d’un bouton WhatsApp porte son origine dans l’objet', async () => {
    prismaMock.contactMessage.findUnique.mockResolvedValue(message({ source: 'WHATSAPP_BUTTON' }));
    const transport = transportReturning();
    await processOutbox({ now: () => NOW, transport });
    expect(transport.send.mock.calls[0]![0].subject).toMatch(/^Nouveau message WhatsApp : /);
  });

  it('message effacé ou coordonnées déjà purgées : abandon sans nouvel essai, rien n’est envoyé', async () => {
    for (const found of [null, message({ contactPurgedAt: new Date('2026-12-01T00:00:00Z') })]) {
      vi.clearAllMocks();
      getEmailConfig.mockReturnValue(CONFIG);
      prismaMock.emailNotification.findMany.mockResolvedValue([row()]);
      prismaMock.emailNotification.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.storeSettings.findUnique.mockResolvedValue({ storeName: 'By Leno’o' });
      prismaMock.contactMessage.findUnique.mockResolvedValue(found);
      const transport = transportReturning();
      const summary = await processOutbox({ now: () => NOW, transport });
      expect(transport.send).not.toHaveBeenCalled();
      expect(summary.failed).toBe(1);
      expect(settleOf().data.status).toBe('FAILED');
    }
  });

  it('sans NEXT_PUBLIC_SITE_URL : l’e-mail part sans bouton « Ouvrir dans l’admin »', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    const transport = transportReturning();
    await processOutbox({ now: () => NOW, transport });
    expect(transport.send.mock.calls[0]![0].html).not.toContain('Ouvrir dans l’admin');
  });
});

describe('sendMessageAlertNow', () => {
  it('se limite à la ligne du message et ne lève jamais', async () => {
    getEmailConfig.mockReturnValue(null);
    await expect(sendMessageAlertNow(KEY)).resolves.toMatchObject({ configured: false });
    prismaMock.emailNotification.findMany.mockRejectedValueOnce(new Error('base'));
    getEmailConfig.mockReturnValue(CONFIG);
    await expect(sendMessageAlertNow(KEY)).resolves.toBeNull();
  });
});
