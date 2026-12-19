import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';

const { requireAdminApi, updateFeedback, deleteFeedback, recordAudit } = vi.hoisted(() => ({ requireAdminApi: vi.fn(), updateFeedback: vi.fn(), deleteFeedback: vi.fn(), recordAudit: vi.fn() }));
vi.mock('@/server/auth/guards', () => ({ requireAdminApi }));
vi.mock('@/server/services/feedback.service', () => ({ updateFeedback, deleteFeedback }));
vi.mock('@/server/services/audit.service', () => ({ recordAudit }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const route = await import('@/app/api/v1/admin/feedback/[id]/route');
const ctx = { params: { id: 'fb_1' } };
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/v1/admin/feedback/fb_1', { method, headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const run = async (handler: typeof route.PUT, request: Request) => {
  const response = await handler(request, ctx);
  return { response, json: (await response.json()) as { ok: boolean; error?: { code: string } } };
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminApi.mockResolvedValue({ id: 'admin_1' });
  updateFeedback.mockResolvedValue({ isPublished: true });
  deleteFeedback.mockResolvedValue(undefined);
});

describe('PUT /api/v1/admin/feedback/[id]', () => {
  it('change l’état d’un retour sans toucher au journal', async () => {
    const { response } = await run(route.PUT, req('PUT', { status: 'TREATED' }));
    expect(response.status).toBe(200);
    expect(updateFeedback).toHaveBeenCalledWith('fb_1', { status: 'TREATED' });
    expect(recordAudit).not.toHaveBeenCalled();
  });

  it('afficher ou retirer un retour est journalisé, sans le texte ni les coordonnées', async () => {
    await run(route.PUT, req('PUT', { isPublished: true }));
    expect(recordAudit).toHaveBeenCalledWith({ action: 'FEEDBACK_PUBLISHED', adminUserId: 'admin_1', details: { id: 'fb_1', isPublished: true } });
  });

  it('refuse un corps vide, une valeur inconnue ou un champ en trop', async () => {
    for (const bad of [{}, { status: 'ARCHIVE' }, { isPublished: 'oui' }, { status: 'SEEN', message: 'x' }]) {
      expect((await run(route.PUT, req('PUT', bad))).response.status, JSON.stringify(bad)).toBe(422);
    }
    expect(updateFeedback).not.toHaveBeenCalled();
  });

  it('refuse sans session admin et depuis un autre site, avant toute écriture', async () => {
    requireAdminApi.mockRejectedValueOnce(new HttpError(401, 'UNAUTHENTICATED', 'Connectez-vous.'));
    expect((await run(route.PUT, req('PUT', { status: 'SEEN' }))).response.status).toBe(401);
    expect((await run(route.PUT, req('PUT', { status: 'SEEN' }, { origin: 'https://autre.example' }))).response.status).toBe(403);
    expect(updateFeedback).not.toHaveBeenCalled();
  });

  it('409 : un retour sans accord d’affichage ne peut pas être publié (l’erreur du service remonte)', async () => {
    updateFeedback.mockRejectedValueOnce(new HttpError(409, 'CONFLICT', 'Ce retour ne peut pas être affiché.'));
    expect((await run(route.PUT, req('PUT', { isPublished: true }))).response.status).toBe(409);
    expect(recordAudit).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/v1/admin/feedback/[id]', () => {
  it('supprime et le note au journal (identifiant seulement)', async () => {
    const { response } = await run(route.DELETE, req('DELETE'));
    expect(response.status).toBe(200);
    expect(deleteFeedback).toHaveBeenCalledWith('fb_1');
    expect(recordAudit).toHaveBeenCalledWith({ action: 'FEEDBACK_DELETED', adminUserId: 'admin_1', details: { id: 'fb_1' } });
  });
});
