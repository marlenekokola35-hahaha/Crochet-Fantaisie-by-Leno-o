import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dressInputSchema } from '@/lib/validation/dress.schema';

// Base, Cloudinary et cache simulés : on vérifie la LOGIQUE du service (exemplaires par identifiant, slugs, redirections, suppression sûre).
const db = {
  product: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  productImage: { findMany: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() },
  productVariant: { findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  slugRedirect: { findFirst: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  occupation: { count: vi.fn() },
  $transaction: vi.fn(),
};
const deleteCloudinaryAssets = vi.fn();
const revalidateDresses = vi.fn();

vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('@/server/services/catalog-cache', () => ({ revalidateCatalog: vi.fn(), revalidateDresses: (...args: unknown[]) => revalidateDresses(...args) }));
vi.mock('@/server/integrations/cloudinary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/integrations/cloudinary')>()),
  getCloudinaryConfig: () => ({ cloudName: 'demo', apiKey: 'k', apiSecret: 's' }),
  deleteCloudinaryAssets: (...args: unknown[]) => deleteCloudinaryAssets(...args),
}));

const { createDress, updateDress, deleteDress, listAdminDresses } = await import('@/server/services/dresses-admin.service');

const image = (id: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/v1/boutique/products/${id}.jpg`,
  publicId: `boutique/products/${id}`,
  alt: `Photo ${id}`,
});
const data = (overrides: Record<string, unknown> = {}) =>
  dressInputSchema.parse({ name: 'Robe Aurore', description: 'Une robe longue.', status: 'DRAFT', images: [], variants: [], ...overrides });
const uniqueViolation = (target: string[]) => new Prisma.PrismaClientKnownRequestError('Unique constraint', { code: 'P2002', clientVersion: '5.22.0', meta: { target } });

const callOf = (mock: ReturnType<typeof vi.fn>, index = 0) => mock.mock.calls[index]![0] as { data: Record<string, any>; where?: Record<string, any> };

beforeEach(() => {
  vi.clearAllMocks();
  db.product.findFirst.mockResolvedValue(null);
  db.product.findMany.mockResolvedValue([]);
  db.product.create.mockImplementation(async ({ data: input }: { data: { slug: string } }) => ({ id: 'p1', slug: input.slug }));
  db.product.update.mockResolvedValue({});
  db.slugRedirect.findFirst.mockResolvedValue(null);
  db.productImage.findMany.mockResolvedValue([]);
  db.productVariant.findMany.mockResolvedValue([]);
  db.occupation.count.mockResolvedValue(0);
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => Promise<unknown>) => callback(db));
});

describe('createDress', () => {
  it('crée une robe de LOCATION, avec ses exemplaires dans l’ordre, la taille servant d’étiquette', async () => {
    await createDress(data({ price24h: 25000, depositAmount: 40000, variants: [{ size: '38', bufferHours: 24 }, { size: '40', isAdjustable: true, measurements: { poitrine: 92 } }] }));
    const { data: input } = callOf(db.product.create);
    expect(input).toMatchObject({ kind: 'RENTAL', name: 'Robe Aurore', slug: 'robe-aurore', price24h: 25000, depositAmount: 40000, status: 'DRAFT', publishedAt: null });
    expect(input['variants'].create).toEqual([
      expect.objectContaining({ label: '38', size: '38', position: 0, bufferHours: 24, isActive: true, isAdjustable: false }),
      expect.objectContaining({ label: '40', size: '40', position: 1, isAdjustable: true, measurements: { poitrine: 92 } }),
    ]);
  });

  it('la colonne de vente héritée reprend le prix de 24 h, ou 0 sans tarif', async () => {
    await createDress(data({ price24h: 25000 }));
    expect(callOf(db.product.create).data['price']).toBe(25000);
    await createDress(data());
    expect(callOf(db.product.create, 1).data['price']).toBe(0);
  });

  it('un tarif absent reste null : « à confirmer », jamais 0 (RM-03)', async () => {
    await createDress(data());
    expect(callOf(db.product.create).data).toMatchObject({ price24h: null, pricePerExtraDay: null, depositAmount: null });
  });

  it('pose la date de première publication quand la robe est publiée dès la création', async () => {
    await createDress(data({ status: 'PUBLISHED', images: [image('a')], price24h: 25000, depositAmount: 40000, variants: [{ size: '38' }] }));
    expect(callOf(db.product.create).data['publishedAt']).toBeInstanceOf(Date);
  });

  it('génère un lien libre en ajoutant un suffixe quand le premier est pris', async () => {
    db.product.findFirst.mockImplementation(async ({ where }: { where: { slug: string } }) => (where.slug === 'robe-aurore' ? { id: 'autre' } : null));
    expect((await createDress(data())).slug).toBe('robe-aurore-2');
  });

  it('refuse un lien choisi à la main déjà pris : 409 sur le champ', async () => {
    db.product.findFirst.mockResolvedValue({ id: 'autre' });
    await expect(createDress(data({ slug: 'robe-prise' }))).rejects.toMatchObject({ status: 409, fields: { slug: expect.any(Array) } });
    expect(db.product.create).not.toHaveBeenCalled();
  });

  it('référence déjà utilisée (contrainte de la base) : 409 sur le champ référence', async () => {
    db.product.create.mockRejectedValue(uniqueViolation(['reference']));
    await expect(createDress(data({ reference: 'R001' }))).rejects.toMatchObject({ status: 409, fields: { reference: expect.any(Array) } });
  });

  it('refuse une photo qui n’est pas hébergée chez nous', async () => {
    await expect(createDress(data({ images: [{ url: 'https://exemple.com/a.jpg', publicId: 'a', alt: 'Photo externe' }] }))).rejects.toMatchObject({ status: 422 });
    expect(db.product.create).not.toHaveBeenCalled();
  });

  it('rafraîchit la collection et la fiche', async () => {
    await createDress(data());
    expect(revalidateDresses).toHaveBeenCalledWith(['robe-aurore']);
  });
});

describe('updateDress', () => {
  const existing = (overrides: Record<string, unknown> = {}) => ({ slug: 'robe-aurore', status: 'PUBLISHED', publishedAt: new Date('2026-11-01T00:00:00Z'), images: [], ...overrides });
  const stored = (id: string, used = false) => ({ id, _count: { reservationItems: used ? 1 : 0, occupations: used ? 1 : 0 } });

  beforeEach(() => {
    db.product.findFirst.mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => (where.id === 'p1' ? existing() : null));
  });

  it('met à jour un exemplaire existant PAR IDENTIFIANT et crée les nouveaux (jamais de recréation)', async () => {
    db.productVariant.findMany.mockResolvedValue([stored('v1', true)]);
    await updateDress('p1', data({ variants: [{ id: 'v1', size: '38' }, { size: '40' }] }));
    expect(db.productVariant.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: expect.objectContaining({ label: '38', size: '38', position: 0 }) });
    expect(db.productVariant.create).toHaveBeenCalledWith({ data: expect.objectContaining({ productId: 'p1', label: '40', position: 1 }) });
    expect(db.productVariant.delete).not.toHaveBeenCalled();
  });

  it('un exemplaire retiré du formulaire : supprimé s’il n’a jamais servi, désactivé sinon (RM-04)', async () => {
    db.productVariant.findMany.mockResolvedValue([stored('v_used', true), stored('v_unused', false), stored('v_kept', false)]);
    await updateDress('p1', data({ variants: [{ id: 'v_kept', size: '38' }] }));
    expect(db.productVariant.update).toHaveBeenCalledWith({ where: { id: 'v_used' }, data: { isActive: false } });
    expect(db.productVariant.delete).toHaveBeenCalledWith({ where: { id: 'v_unused' } });
    expect(db.productVariant.delete).toHaveBeenCalledTimes(1);
  });

  it('refuse un exemplaire qui n’appartient pas à cette robe', async () => {
    db.productVariant.findMany.mockResolvedValue([stored('v1')]);
    await expect(updateDress('p1', data({ variants: [{ id: 'v_autre', size: '38' }] }))).rejects.toMatchObject({ status: 422 });
  });

  it('robe inconnue ou qui n’est pas une robe de location : 404', async () => {
    await expect(updateDress('inconnue', data())).rejects.toMatchObject({ status: 404 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('changement de lien sur une robe publiée : l’ancien lien redirige vers le nouveau (RM-44)', async () => {
    await updateDress('p1', data({ slug: 'robe-aurore-bordeaux' }));
    expect(db.slugRedirect.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { entity: 'PRODUCT', fromSlug: 'robe-aurore', productId: 'p1' } }));
    expect(revalidateDresses).toHaveBeenCalledWith(['robe-aurore-bordeaux', 'robe-aurore']);
  });

  it('changement de lien sur un brouillon : aucune redirection (le lien n’a jamais été public)', async () => {
    db.product.findFirst.mockImplementation(async ({ where }: { where: { id?: string } }) => (where.id === 'p1' ? existing({ status: 'DRAFT', publishedAt: null }) : null));
    await updateDress('p1', data({ slug: 'autre-lien' }));
    expect(db.slugRedirect.upsert).not.toHaveBeenCalled();
  });

  it('garde la date de première publication', async () => {
    await updateDress('p1', data());
    expect(callOf(db.product.update).data['publishedAt']).toEqual(new Date('2026-11-01T00:00:00Z'));
  });

  it('supprime chez Cloudinary les photos retirées, après l’enregistrement', async () => {
    db.product.findFirst.mockImplementation(async ({ where }: { where: { id?: string } }) => (where.id === 'p1' ? existing({ images: [{ publicId: 'boutique/products/a' }, { publicId: 'boutique/products/b' }] }) : null));
    await updateDress('p1', data({ images: [image('a')] }));
    expect(deleteCloudinaryAssets).toHaveBeenCalledWith(['boutique/products/b']);
  });

  it('taille déjà prise par un exemplaire (même désactivé) : 409 sur les exemplaires', async () => {
    db.$transaction.mockRejectedValueOnce(uniqueViolation(['productId', 'label']));
    await expect(updateDress('p1', data({ variants: [{ size: '38' }] }))).rejects.toMatchObject({ status: 409, fields: { variants: expect.any(Array) } });
  });
});

describe('deleteDress', () => {
  const dress = (reservationItems = 0) => ({ slug: 'robe-aurore', images: [{ publicId: 'boutique/products/a' }], _count: { reservationItems } });

  it('supprime une robe jamais réservée et ses photos', async () => {
    db.product.findFirst.mockResolvedValue(dress());
    await deleteDress('p1');
    expect(db.product.delete).toHaveBeenCalledWith({ where: { id: 'p1' } });
    expect(deleteCloudinaryAssets).toHaveBeenCalledWith(['boutique/products/a']);
    expect(revalidateDresses).toHaveBeenCalledWith(['robe-aurore']);
  });

  it('refuse une robe déjà réservée : on l’archive, l’historique garde sa référence', async () => {
    db.product.findFirst.mockResolvedValue(dress(2));
    await expect(deleteDress('p1')).rejects.toMatchObject({ status: 409 });
    expect(db.product.delete).not.toHaveBeenCalled();
  });

  it('refuse une robe dont un exemplaire a déjà été bloqué', async () => {
    db.product.findFirst.mockResolvedValue(dress());
    db.occupation.count.mockResolvedValue(1);
    await expect(deleteDress('p1')).rejects.toMatchObject({ status: 409 });
    expect(db.product.delete).not.toHaveBeenCalled();
  });

  it('robe inconnue : 404', async () => {
    await expect(deleteDress('inconnue')).rejects.toMatchObject({ status: 404 });
  });
});

describe('listAdminDresses', () => {
  it('ne liste que les robes de location, hors archivées par défaut', async () => {
    await listAdminDresses();
    expect(db.product.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { kind: 'RENTAL', status: { not: 'ARCHIVED' } } }));
  });

  it('filtre par statut et cherche par nom ou référence', async () => {
    await listAdminDresses({ status: 'PUBLISHED', query: ' aurore ' });
    const { where } = db.product.findMany.mock.calls[0]![0] as { where: Record<string, any> };
    expect(where).toMatchObject({ kind: 'RENTAL', status: 'PUBLISHED' });
    expect(where['OR']).toEqual([{ name: { contains: 'aurore', mode: 'insensitive' } }, { reference: { contains: 'aurore', mode: 'insensitive' } }]);
  });
});
