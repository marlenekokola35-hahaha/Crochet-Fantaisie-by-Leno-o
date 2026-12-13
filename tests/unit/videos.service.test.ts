import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
  const siteVideo = { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn(), delete: vi.fn() };
  const prisma = {
    siteVideo,
    product: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    creationOrder: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  };
  return prisma;
});
const cloudinary = vi.hoisted(() => ({ getCloudinaryConfig: vi.fn(), isOwnCloudinaryVideo: vi.fn(), deleteCloudinaryAssets: vi.fn() }));
const links = vi.hoisted(() => ({ resolveVideoLink: vi.fn() }));
const cache = vi.hoisted(() => ({ revalidateVideos: vi.fn() }));
const audit = vi.hoisted(() => ({ resolveActor: vi.fn(), recordAudit: vi.fn() }));

vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/integrations/cloudinary', () => cloudinary);
vi.mock('@/server/integrations/video-link', () => links);
vi.mock('@/server/services/catalog-cache', () => cache);
vi.mock('@/server/services/rental-audit', () => audit);

const service = await import('@/server/services/videos.service');

const YT = { kind: 'ok', link: { provider: 'YOUTUBE', externalId: 'dQw4w9WgXcQ', canonicalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', embeddable: true } };
const UPLOAD = { url: 'https://res.cloudinary.com/demo/video/upload/v1/boutique/videos/a.mp4', publicId: 'boutique/videos/a' };

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.SKIP_DB_AT_BUILD;
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => unknown) => callback(db));
  db.siteVideo.count.mockResolvedValue(0);
  db.siteVideo.findFirst.mockResolvedValue(null);
  db.siteVideo.create.mockResolvedValue({ id: 'new-1' });
  db.product.findFirst.mockResolvedValue({ slug: 'robe-emeraude' });
  db.creationOrder.findUnique.mockResolvedValue({ id: 'cre-1' });
  cloudinary.getCloudinaryConfig.mockReturnValue({ cloudName: 'demo' });
  cloudinary.isOwnCloudinaryVideo.mockReturnValue(true);
  links.resolveVideoLink.mockResolvedValue(YT);
  audit.resolveActor.mockResolvedValue('admin-1');
});

const gallery = { slot: 'HOME_GALLERY' as const, title: 'Coulisses', isPublished: true };

describe('getHomeVideos', () => {
  it('sépare le héros (un fichier) et la galerie, en ne gardant que ce qui est affichable', async () => {
    db.siteVideo.findMany
      .mockResolvedValueOnce([{ id: 'h1', title: 'Fond', source: 'UPLOAD', provider: 'CLOUDINARY', url: UPLOAD.url, externalId: null }])
      .mockResolvedValueOnce([
        { id: 'g1', title: 'Défilé', source: 'LINK', provider: 'YOUTUBE', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', externalId: 'dQw4w9WgXcQ' },
        { id: 'g2', title: 'Adresse altérée', source: 'UPLOAD', provider: 'CLOUDINARY', url: 'https://exemple.com/a.mp4', externalId: null },
      ]);
    const result = await service.getHomeVideos();
    expect(result.hero?.id).toBe('h1');
    expect(result.hero?.src).toContain('w_1280');
    expect(result.gallery.map((video) => video.id)).toEqual(['g1']);
    expect(db.siteVideo.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { slot: 'HOME_HERO', isPublished: true, source: 'UPLOAD' } }));
  });

  it('une panne de base ne casse jamais l’accueil : rien à afficher', async () => {
    db.siteVideo.findMany.mockRejectedValue(new Error('connexion refusée'));
    expect(await service.getHomeVideos()).toEqual({ hero: null, gallery: [] });
  });

  it('pendant la construction sans base : rien à afficher, aucune requête', async () => {
    process.env.SKIP_DB_AT_BUILD = '1';
    expect(await service.getHomeVideos()).toEqual({ hero: null, gallery: [] });
    expect(db.siteVideo.findMany).not.toHaveBeenCalled();
  });
});

describe('getDressVideos', () => {
  it('ne lit que les vidéos publiées de cette robe', async () => {
    db.siteVideo.findMany.mockResolvedValue([]);
    await service.getDressVideos('p1');
    expect(db.siteVideo.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { slot: 'DRESS', productId: 'p1', isPublished: true } }));
  });
  it('panne de base : liste vide', async () => {
    db.siteVideo.findMany.mockRejectedValue(new Error('x'));
    expect(await service.getDressVideos('p1')).toEqual([]);
  });
});

describe('createVideo', () => {
  it('un lien YouTube : enregistré avec son identifiant, à la suite des autres, et l’accueil est rafraîchi', async () => {
    db.siteVideo.findFirst.mockResolvedValue({ position: 2 });
    const result = await service.createVideo({ ...gallery, source: 'LINK', link: 'https://youtu.be/dQw4w9WgXcQ' }, { id: 'admin-1' });
    expect(result).toEqual({ id: 'new-1' });
    expect(db.siteVideo.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slot: 'HOME_GALLERY', source: 'LINK', provider: 'YOUTUBE', externalId: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', publicId: null, position: 3, isPublished: true }),
      select: { id: true },
    });
    expect(audit.recordAudit).toHaveBeenCalledWith(db, 'video.added', 'admin-1', { slot: 'HOME_GALLERY', source: 'LINK', provider: 'YOUTUBE' });
    expect(cache.revalidateVideos).toHaveBeenCalledWith([]);
  });

  it('un fichier : doit venir de NOTRE Cloudinary, sinon refus 422 et rien n’est enregistré', async () => {
    cloudinary.isOwnCloudinaryVideo.mockReturnValue(false);
    await expect(service.createVideo({ ...gallery, source: 'UPLOAD', upload: UPLOAD }, null)).rejects.toMatchObject({ status: 422 });
    expect(db.siteVideo.create).not.toHaveBeenCalled();
  });

  it('un fichier valide : enregistré en CLOUDINARY avec son identifiant pour pouvoir le supprimer', async () => {
    await service.createVideo({ ...gallery, source: 'UPLOAD', upload: UPLOAD }, null);
    expect(db.siteVideo.create).toHaveBeenCalledWith({ data: expect.objectContaining({ provider: 'CLOUDINARY', url: UPLOAD.url, publicId: UPLOAD.publicId, externalId: null }), select: { id: true } });
  });

  it('un lien refusé par l’analyse : 422 avec le message sur le champ « link »', async () => {
    links.resolveVideoLink.mockResolvedValue({ kind: 'error', message: 'Ce lien n’est pas valide.' });
    await expect(service.createVideo({ ...gallery, source: 'LINK', link: 'n’importe quoi' }, null)).rejects.toMatchObject({ status: 422, fields: { link: ['Ce lien n’est pas valide.'] } });
    expect(db.siteVideo.create).not.toHaveBeenCalled();
  });

  it('une vidéo de robe : la robe doit exister, et sa fiche est rafraîchie', async () => {
    await service.createVideo({ slot: 'DRESS', productId: 'p1', title: 'Portée', source: 'LINK', link: 'x', isPublished: true }, null);
    expect(db.product.findFirst).toHaveBeenCalledWith({ where: { id: 'p1', kind: 'RENTAL' }, select: { slug: true } });
    expect(cache.revalidateVideos).toHaveBeenCalledWith(['robe-emeraude']);
    db.product.findFirst.mockResolvedValue(null);
    await expect(service.createVideo({ slot: 'DRESS', productId: 'zzz', title: 'Portée', source: 'LINK', link: 'x', isPublished: true }, null)).rejects.toMatchObject({ status: 404 });
  });

  it('une vidéo de commande de création : la commande doit exister, et elle n’est jamais « masquée »', async () => {
    await service.createVideo({ slot: 'CREATION', creationOrderId: 'cre-1', title: 'Tenue', source: 'LINK', link: 'x', isPublished: false }, null);
    expect(db.siteVideo.create).toHaveBeenCalledWith({ data: expect.objectContaining({ slot: 'CREATION', creationOrderId: 'cre-1', productId: null, isPublished: true }), select: { id: true } });
    db.creationOrder.findUnique.mockResolvedValue(null);
    await expect(service.createVideo({ slot: 'CREATION', creationOrderId: 'nope', title: 'Tenue', source: 'LINK', link: 'x', isPublished: true }, null)).rejects.toMatchObject({ status: 404 });
  });

  it('la limite de l’emplacement est tenue (409) même si deux ajouts arrivent en même temps', async () => {
    db.siteVideo.count.mockResolvedValue(8);
    await expect(service.createVideo({ ...gallery, source: 'LINK', link: 'x' }, null)).rejects.toMatchObject({ status: 409 });
    expect(db.siteVideo.create).not.toHaveBeenCalled();
  });
});

describe('updateVideo', () => {
  it('change le titre et la publication', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'v1', slot: 'HOME_GALLERY', productId: null });
    await service.updateVideo('v1', { title: 'Nouveau titre', isPublished: false });
    expect(db.siteVideo.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: { title: 'Nouveau titre', isPublished: false } });
  });
  it('une vidéo de création n’a pas d’état « publié » : la demande est ignorée', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'v1', slot: 'CREATION', productId: null });
    await service.updateVideo('v1', { isPublished: false });
    expect(db.siteVideo.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: {} });
  });
  it('vidéo inconnue : 404', async () => {
    db.siteVideo.findUnique.mockResolvedValue(null);
    await expect(service.updateVideo('x', { title: 'Titre' })).rejects.toMatchObject({ status: 404 });
  });
});

describe('moveVideo', () => {
  it('réécrit toutes les positions (deux vidéos peuvent partager la même) dans le nouvel ordre', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'b', slot: 'HOME_GALLERY', productId: null, creationOrderId: null });
    db.siteVideo.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    await service.moveVideo('b', 'up');
    const written = db.siteVideo.update.mock.calls.map((call: unknown[]) => {
      const arg = call[0] as { where: { id: string }; data: { position: number } };
      return [arg.where.id, arg.data.position];
    });
    expect(written).toEqual([['b', 0], ['a', 1], ['c', 2]]);
  });
  it('en haut de la liste : monter ne change rien', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'a', slot: 'HOME_GALLERY', productId: null, creationOrderId: null });
    db.siteVideo.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await service.moveVideo('a', 'up');
    expect(db.siteVideo.update).not.toHaveBeenCalled();
  });
});

describe('deleteVideo', () => {
  it('un fichier : la ligne est retirée, puis le fichier chez Cloudinary (type vidéo)', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'v1', slot: 'HOME_GALLERY', source: 'UPLOAD', provider: 'CLOUDINARY', publicId: 'boutique/videos/a', productId: null });
    await service.deleteVideo('v1', { id: 'admin-1' });
    expect(db.siteVideo.delete).toHaveBeenCalledWith({ where: { id: 'v1' } });
    expect(audit.recordAudit).toHaveBeenCalledWith(db, 'video.removed', 'admin-1', { slot: 'HOME_GALLERY', source: 'UPLOAD', provider: 'CLOUDINARY' });
    expect(cloudinary.deleteCloudinaryAssets).toHaveBeenCalledWith(['boutique/videos/a'], 'video');
  });
  it('un lien : rien à supprimer chez Cloudinary', async () => {
    db.siteVideo.findUnique.mockResolvedValue({ id: 'v2', slot: 'HOME_GALLERY', source: 'LINK', provider: 'TIKTOK', publicId: null, productId: null });
    await service.deleteVideo('v2', null);
    expect(cloudinary.deleteCloudinaryAssets).not.toHaveBeenCalled();
  });
  it('vidéo inconnue : 404', async () => {
    db.siteVideo.findUnique.mockResolvedValue(null);
    await expect(service.deleteVideo('x', null)).rejects.toMatchObject({ status: 404 });
  });
});
