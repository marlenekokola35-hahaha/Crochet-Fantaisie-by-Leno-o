import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/server/http';

const { requireAdminApi, consumeRateLimit, createVideo, updateVideo, moveVideo, deleteVideo, resolveVideoLink } = vi.hoisted(() => ({
  requireAdminApi: vi.fn(),
  consumeRateLimit: vi.fn(),
  createVideo: vi.fn(),
  updateVideo: vi.fn(),
  moveVideo: vi.fn(),
  deleteVideo: vi.fn(),
  resolveVideoLink: vi.fn(),
}));
vi.mock('@/server/auth/guards', () => ({ requireAdminApi }));
vi.mock('@/server/services/rate-limit', () => ({ consumeRateLimit }));
vi.mock('@/server/services/videos.service', () => ({ createVideo, updateVideo, moveVideo, deleteVideo }));
vi.mock('@/server/integrations/video-link', () => ({ resolveVideoLink }));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logError: vi.fn() }));

const collection = await import('@/app/api/v1/admin/videos/route');
const item = await import('@/app/api/v1/admin/videos/[id]/route');
const move = await import('@/app/api/v1/admin/videos/[id]/move/route');
const linkCheck = await import('@/app/api/v1/admin/video-link/route');

type Json = { ok: boolean; data?: any; error?: { code: string; message: string; fields?: Record<string, string[]> } };
const json = async (response: Response) => (await response.json()) as Json;
type Handler = (request: Request, context: any) => Promise<Response>;
const call = (handler: Handler, method: string, path: string, body?: unknown, headers: Record<string, string> = {}, context: unknown = { params: { id: 'v1' } }) =>
  handler(new Request(`http://localhost${path}`, { method, headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), context);

const VALID = { slot: 'HOME_GALLERY', source: 'LINK', title: 'Coulisses', link: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', isPublished: true };

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminApi.mockResolvedValue({ id: 'admin_1', name: 'Awa', email: 'a@b.ci', role: 'OWNER' });
  consumeRateLimit.mockResolvedValue({ allowed: true, count: 1, retryAfterSeconds: 60 });
  createVideo.mockResolvedValue({ id: 'new-1' });
  resolveVideoLink.mockResolvedValue({ kind: 'ok', link: { provider: 'TIKTOK', externalId: '7234567890123456789', canonicalUrl: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', embeddable: true } });
});

describe('POST /api/v1/admin/videos', () => {
  it('201 : ajoute la vidéo avec les données lues par le schéma', async () => {
    const response = await call(collection.POST, 'POST', '/api/v1/admin/videos', VALID);
    expect(response.status).toBe(201);
    expect(await json(response)).toEqual({ ok: true, data: { id: 'new-1' } });
    expect(createVideo).toHaveBeenCalledWith(expect.objectContaining({ slot: 'HOME_GALLERY', source: 'LINK', title: 'Coulisses' }), { id: 'admin_1', name: 'Awa', email: 'a@b.ci', role: 'OWNER' });
  });

  it('401 sans session : rien n’est lu ni enregistré', async () => {
    requireAdminApi.mockRejectedValue(new HttpError(401, 'UNAUTHENTICATED', 'Connexion requise.'));
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', VALID)).status).toBe(401);
    expect(createVideo).not.toHaveBeenCalled();
  });

  it('403 pour une requête venue d’un autre site', async () => {
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', VALID, { origin: 'https://site-pirate.example' })).status).toBe(403);
    expect(createVideo).not.toHaveBeenCalled();
  });

  it('422 : le fond de l’accueil refuse un lien (lecture automatique : un fichier est nécessaire)', async () => {
    const response = await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, slot: 'HOME_HERO' });
    expect(response.status).toBe(422);
    expect((await json(response)).error?.fields?.source?.[0]).toContain('fichier vidéo');
    expect(createVideo).not.toHaveBeenCalled();
  });

  it('422 : lien dangereux, vide ou vers un réseau privé', async () => {
    for (const link of ['javascript:alert(1)', '', 'https://127.0.0.1/a', 'https://nom:mdp@exemple.com/a']) {
      const response = await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, link });
      expect(response.status).toBe(422);
      expect((await json(response)).error?.fields?.link).toBeDefined();
    }
    expect(createVideo).not.toHaveBeenCalled();
  });

  it('422 : une robe sans robe, une création sans commande, un fichier sans envoi', async () => {
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, slot: 'DRESS' })).status).toBe(422);
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, slot: 'CREATION' })).status).toBe(422);
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, source: 'UPLOAD', link: null })).status).toBe(422);
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, slot: 'HOME_GALLERY', productId: 'p1' })).status).toBe(422);
  });

  it('422 : titre manquant ou trop long', async () => {
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, title: '' })).status).toBe(422);
    expect((await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, title: 'x'.repeat(121) })).status).toBe(422);
  });

  it('un lien court TikTok passe la validation (il sera lu par le service)', async () => {
    const response = await call(collection.POST, 'POST', '/api/v1/admin/videos', { ...VALID, link: 'https://vm.tiktok.com/ZMabc123/' });
    expect(response.status).toBe(201);
  });
});

describe('PUT /api/v1/admin/videos/[id]', () => {
  it('change le titre', async () => {
    const response = await call(item.PUT, 'PUT', '/api/v1/admin/videos/v1', { title: 'Nouveau titre' });
    expect(response.status).toBe(200);
    expect(updateVideo).toHaveBeenCalledWith('v1', { title: 'Nouveau titre' });
  });
  it('422 : rien à modifier, ou un champ inconnu', async () => {
    expect((await call(item.PUT, 'PUT', '/api/v1/admin/videos/v1', {})).status).toBe(422);
    expect((await call(item.PUT, 'PUT', '/api/v1/admin/videos/v1', { slot: 'DRESS' })).status).toBe(422);
    expect(updateVideo).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/v1/admin/videos/[id]', () => {
  it('retire la vidéo pour l’administratrice connectée', async () => {
    const response = await call(item.DELETE, 'DELETE', '/api/v1/admin/videos/v1');
    expect(response.status).toBe(200);
    expect(deleteVideo).toHaveBeenCalledWith('v1', { id: 'admin_1', name: 'Awa', email: 'a@b.ci', role: 'OWNER' });
  });
  it('401 sans session', async () => {
    requireAdminApi.mockRejectedValue(new HttpError(401, 'UNAUTHENTICATED', 'Connexion requise.'));
    expect((await call(item.DELETE, 'DELETE', '/api/v1/admin/videos/v1')).status).toBe(401);
    expect(deleteVideo).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/admin/videos/[id]/move', () => {
  it('monte ou descend', async () => {
    expect((await call(move.POST, 'POST', '/api/v1/admin/videos/v1/move', { direction: 'down' })).status).toBe(200);
    expect(moveVideo).toHaveBeenCalledWith('v1', 'down');
  });
  it('422 pour une direction inconnue', async () => {
    expect((await call(move.POST, 'POST', '/api/v1/admin/videos/v1/move', { direction: 'left' })).status).toBe(422);
    expect(moveVideo).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/admin/video-link', () => {
  it('dit ce qu’est le lien, sans rien enregistrer', async () => {
    const response = await call(linkCheck.POST, 'POST', '/api/v1/admin/video-link', { url: 'https://vm.tiktok.com/ZMabc123/' });
    expect(response.status).toBe(200);
    expect((await json(response)).data).toEqual({ provider: 'TIKTOK', providerName: 'TikTok', canonicalUrl: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', embeddable: true });
    expect(createVideo).not.toHaveBeenCalled();
  });
  it('422 avec le message sur le champ « link » quand le lien est refusé', async () => {
    resolveVideoLink.mockResolvedValue({ kind: 'error', message: 'Ce lien n’est pas valide.' });
    const response = await call(linkCheck.POST, 'POST', '/api/v1/admin/video-link', { url: 'xxx' });
    expect(response.status).toBe(422);
    expect((await json(response)).error?.fields?.link).toEqual(['Ce lien n’est pas valide.']);
  });
  it('429 quand trop de vérifications ont eu lieu : aucun lien n’est suivi', async () => {
    consumeRateLimit.mockResolvedValue({ allowed: false, count: 121, retryAfterSeconds: 300 });
    expect((await call(linkCheck.POST, 'POST', '/api/v1/admin/video-link', { url: 'https://youtu.be/dQw4w9WgXcQ' })).status).toBe(429);
    expect(resolveVideoLink).not.toHaveBeenCalled();
  });
  it('401 sans session', async () => {
    requireAdminApi.mockRejectedValue(new HttpError(401, 'UNAUTHENTICATED', 'Connexion requise.'));
    expect((await call(linkCheck.POST, 'POST', '/api/v1/admin/video-link', { url: 'x' })).status).toBe(401);
    expect(resolveVideoLink).not.toHaveBeenCalled();
  });
});
