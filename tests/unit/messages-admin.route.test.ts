import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';

const { requireAdminApi, markContactMessageRead, setContactMessageStatus, setContactMessageNote } = vi.hoisted(() => ({
  requireAdminApi: vi.fn(),
  markContactMessageRead: vi.fn(),
  setContactMessageStatus: vi.fn(),
  setContactMessageNote: vi.fn(),
}));
vi.mock('@/server/auth/guards', () => ({ requireAdminApi }));
vi.mock('@/server/services/contact-messages.service', () => ({ markContactMessageRead, setContactMessageStatus, setContactMessageNote }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const route = await import('@/app/api/v1/admin/messages/[id]/route');

const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/v1/admin/messages/msg1', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'localhost', ...headers },
    body: JSON.stringify(body),
  });
const ctx = { params: { id: 'msg1' } };
const call = async (body: unknown, headers?: Record<string, string>) => {
  const response = await route.POST(request(body, headers), ctx);
  return { response, json: (await response.json()) as { ok: boolean; error?: { code: string } } };
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminApi.mockResolvedValue({ id: 'admin_1', name: 'Leno’o', email: 'a@b.ci', role: 'OWNER' });
  markContactMessageRead.mockResolvedValue(true);
  setContactMessageStatus.mockResolvedValue(true);
  setContactMessageNote.mockResolvedValue(true);
});

describe('POST /api/v1/admin/messages/[id]', () => {
  it('« read » passe le message en « Lu », et ne dit pas non si c’était déjà fait', async () => {
    markContactMessageRead.mockResolvedValueOnce(false);
    const { response, json } = await call({ action: 'read' });
    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(markContactMessageRead).toHaveBeenCalledWith('msg1');
  });

  it('« status » change le statut ; une valeur inconnue est refusée', async () => {
    const ok = await call({ action: 'status', status: 'DONE' });
    expect(ok.response.status).toBe(200);
    expect(setContactMessageStatus).toHaveBeenCalledWith('msg1', 'DONE');
    const bad = await call({ action: 'status', status: 'ARCHIVE' });
    expect(bad.response.status).toBe(422);
  });

  it('« note » enregistre la note ; trop longue : refusée', async () => {
    expect((await call({ action: 'note', note: 'À rappeler jeudi' })).response.status).toBe(200);
    expect(setContactMessageNote).toHaveBeenCalledWith('msg1', 'À rappeler jeudi');
    expect((await call({ action: 'note', note: 'x'.repeat(1001) })).response.status).toBe(422);
  });

  it('404 : le message n’existe plus', async () => {
    setContactMessageStatus.mockResolvedValueOnce(false);
    const { response, json } = await call({ action: 'status', status: 'READ' });
    expect(response.status).toBe(404);
    expect(json.error?.code).toBe('NOT_FOUND');
  });

  it('refuse sans session admin et depuis un autre site, avant toute écriture', async () => {
    requireAdminApi.mockRejectedValueOnce(new HttpError(401, 'UNAUTHENTICATED', 'Connectez-vous.'));
    expect((await call({ action: 'read' })).response.status).toBe(401);
    const foreign = await call({ action: 'read' }, { origin: 'https://autre-site.example' });
    expect(foreign.response.status).toBe(403);
    expect(markContactMessageRead).not.toHaveBeenCalled();
  });
});
