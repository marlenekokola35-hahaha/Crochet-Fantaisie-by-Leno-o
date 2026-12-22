import { Prisma } from '@prisma/client';
import type { ProductStatusValue } from '@/lib/constants/product';
import { findFreeSlug, slugify } from '@/lib/slug';
import type { DressData, DressVariantData } from '@/lib/validation/dress.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { revalidateDresses } from '@/server/services/catalog-cache';
import { assertImagesAreOurs, deleteUnreferencedImages, isProductSlugTaken } from '@/server/services/products.service';

// Écran « Robes » du back-office (CDC §7.1, RM-42 à RM-46) : le catalogue se saisit ici, sans passer par la base.
// Un MODÈLE (table Product, kind = RENTAL) porte photos, tarifs, caution et consignes ; ses EXEMPLAIRES (ProductVariant) sont les pièces
// physiques, une par taille, chacune avec son propre calendrier. Le propriétaire seul y accède (garde posée sur les routes et les pages).

export interface AdminDressFilter {
  /** Sans statut : toutes les robes SAUF les archivées (elles ont leur propre onglet). */
  status?: ProductStatusValue | undefined;
  query?: string | undefined;
}

// ---------------------------------------------------------------------------
// Lectures
// ---------------------------------------------------------------------------

export async function listAdminDresses(filter: AdminDressFilter = {}) {
  const query = filter.query?.trim();
  return prisma.product.findMany({
    where: {
      kind: 'RENTAL',
      status: filter.status ? filter.status : { not: 'ARCHIVED' },
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: 'insensitive' as const } },
              { reference: { contains: query, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 200,
    select: {
      id: true,
      name: true,
      slug: true,
      reference: true,
      status: true,
      price24h: true,
      depositAmount: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
      variants: { select: { isActive: true } },
    },
  });
}

export async function getAdminDress(id: string) {
  const dress = await prisma.product.findFirst({
    where: { id, kind: 'RENTAL' },
    select: {
      id: true,
      name: true,
      slug: true,
      reference: true,
      description: true,
      occasions: true,
      careInstructions: true,
      price24h: true,
      pricePerExtraDay: true,
      pricePhotoShoot: true,
      pricePhotoHalfDay: true,
      pricePhotoExtraHour: true,
      depositAmount: true,
      replacementValue: true,
      purchasePrice: true,
      colorHex: true,
      garment: true,
      categoryId: true,
      status: true,
      sortOrder: true,
      seoTitle: true,
      metaDescription: true,
      images: { orderBy: { position: 'asc' }, select: { url: true, publicId: true, alt: true } },
      variants: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          size: true,
          label: true,
          measurements: true,
          isAdjustable: true,
          condition: true,
          bufferHours: true,
          notes: true,
          isActive: true,
          // Un exemplaire déjà réservé (ou bloqué) ne se supprime jamais : le formulaire propose seulement de le désactiver.
          _count: { select: { reservationItems: true, occupations: true } },
        },
      },
    },
  });
  return dress;
}

// ---------------------------------------------------------------------------
// Erreurs
// ---------------------------------------------------------------------------

const slugTakenError = () => new HttpError(409, 'CONFLICT', 'Ce lien est déjà utilisé.', { fields: { slug: ['Ce lien est déjà utilisé par un autre produit.'] } });
const referenceTakenError = () => new HttpError(409, 'CONFLICT', 'Cette référence est déjà utilisée.', { fields: { reference: ['Cette référence est déjà utilisée par une autre robe.'] } });
const variantTakenError = () =>
  new HttpError(409, 'CONFLICT', 'Une taille est en double.', { fields: { variants: ['Une taille existe déjà pour cette robe (peut-être désactivée plus bas). Change la taille ou réactive l’exemplaire.'] } });
const notFound = () => new HttpError(404, 'NOT_FOUND', 'Robe introuvable.');

/** Deux requêtes simultanées peuvent passer les vérifications : les contraintes uniques de la base tranchent. */
function rethrowKnownErrors(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const target = error.meta?.target;
      const fields = Array.isArray(target) ? target.map(String) : typeof target === 'string' ? [target] : [];
      if (fields.some((field) => field.includes('reference'))) throw referenceTakenError();
      if (fields.some((field) => field.includes('label') || field.includes('sku'))) throw variantTakenError();
      throw slugTakenError();
    }
    if (error.code === 'P2025') throw notFound();
  }
  throw error;
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

function scalarFields(data: DressData) {
  return {
    name: data.name,
    description: data.description,
    kind: 'RENTAL' as const,
    // `price` est la colonne de vente de la boutique d'origine (V2), obligatoire en base : elle reprend le prix de 24 h, jamais affichée en V1.
    price: data.price24h ?? 0,
    reference: data.reference,
    price24h: data.price24h,
    pricePerExtraDay: data.pricePerExtraDay,
    pricePhotoShoot: data.pricePhotoShoot,
    pricePhotoHalfDay: data.pricePhotoHalfDay,
    pricePhotoExtraHour: data.pricePhotoExtraHour,
    depositAmount: data.depositAmount,
    replacementValue: data.replacementValue,
    purchasePrice: data.purchasePrice,
    colorHex: data.colorHex,
    garment: data.garment,
    categoryId: data.categoryId,
    careInstructions: data.careInstructions,
    occasions: data.occasions,
    status: data.status,
    sortOrder: data.sortOrder,
    seoTitle: data.seoTitle,
    metaDescription: data.metaDescription,
  };
}

/** Champs d'un exemplaire : la taille sert aussi de libellé (`label`, unique par robe). */
function variantFields(variant: DressVariantData, position: number) {
  return {
    label: variant.size,
    size: variant.size,
    measurements: variant.measurements ?? Prisma.DbNull,
    isAdjustable: variant.isAdjustable,
    condition: variant.condition,
    bufferHours: variant.bufferHours,
    notes: variant.notes,
    isActive: variant.isActive,
    position,
  };
}

export async function createDress(data: DressData): Promise<{ id: string; slug: string }> {
  assertImagesAreOurs(data.images);

  let slug: string;
  if (data.slug) {
    if (await isProductSlugTaken(data.slug)) throw slugTakenError();
    slug = data.slug;
  } else {
    slug = await findFreeSlug(slugify(data.name), 'robe', (candidate) => isProductSlugTaken(candidate));
  }

  try {
    const dress = await prisma.product.create({
      data: {
        ...scalarFields(data),
        slug,
        // Première publication : la date est posée ici, et jamais modifiée ensuite.
        publishedAt: data.status === 'PUBLISHED' ? new Date() : null,
        images: { create: data.images.map((image, position) => ({ ...image, position })) },
        variants: { create: data.variants.map((variant, position) => variantFields(variant, position)) },
      },
      select: { id: true, slug: true },
    });
    revalidateDresses([dress.slug]);
    return dress;
  } catch (error) {
    return rethrowKnownErrors(error);
  }
}

export async function updateDress(id: string, data: DressData): Promise<{ id: string; slug: string }> {
  assertImagesAreOurs(data.images);

  const existing = await prisma.product.findFirst({
    where: { id, kind: 'RENTAL' },
    select: { slug: true, status: true, publishedAt: true, images: { select: { publicId: true } } },
  });
  if (!existing) throw notFound();

  let slug = existing.slug;
  const slugChanged = Boolean(data.slug) && data.slug !== existing.slug;
  if (slugChanged && data.slug) {
    if (await isProductSlugTaken(data.slug, id)) throw slugTakenError();
    slug = data.slug;
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          ...scalarFields(data),
          slug,
          // On garde la date de première publication ; elle n'est posée que la première fois.
          publishedAt: existing.publishedAt ?? (data.status === 'PUBLISHED' ? new Date() : null),
        },
      });

      // Exemplaires mis à jour PAR IDENTIFIANT : recréer une pièce casserait ses occupations et l'historique de ses réservations.
      const stored = await tx.productVariant.findMany({
        where: { productId: id },
        select: { id: true, _count: { select: { reservationItems: true, occupations: true } } },
      });
      const storedIds = new Set(stored.map((variant) => variant.id));
      const foreign = data.variants.find((variant) => variant.id !== undefined && !storedIds.has(variant.id));
      if (foreign) {
        throw new HttpError(422, 'VALIDATION_ERROR', 'Un exemplaire n’appartient pas à cette robe. Recharge la page.', { fields: { variants: ['Un exemplaire n’appartient pas à cette robe. Recharge la page.'] } });
      }

      const keptIds = new Set(data.variants.flatMap((variant) => (variant.id ? [variant.id] : [])));
      for (const variant of stored) {
        if (keptIds.has(variant.id)) continue;
        const used = variant._count.reservationItems > 0 || variant._count.occupations > 0;
        // Retiré du formulaire : supprimé s'il n'a jamais servi, simplement désactivé sinon (l'historique des réservations le référence).
        if (used) await tx.productVariant.update({ where: { id: variant.id }, data: { isActive: false } });
        else await tx.productVariant.delete({ where: { id: variant.id } });
      }
      for (const [position, variant] of data.variants.entries()) {
        if (variant.id) await tx.productVariant.update({ where: { id: variant.id }, data: variantFields(variant, position) });
        else await tx.productVariant.create({ data: { productId: id, ...variantFields(variant, position) } });
      }

      await tx.productImage.deleteMany({ where: { productId: id } });
      if (data.images.length > 0) {
        await tx.productImage.createMany({ data: data.images.map((image, position) => ({ ...image, productId: id, position })) });
      }

      if (slugChanged) {
        // Retour à un ancien lien : il n'a plus à rediriger.
        await tx.slugRedirect.deleteMany({ where: { entity: 'PRODUCT', fromSlug: slug } });
        // Une robe déjà publiée (ou archivée) a pu être partagée : son ancien lien redirige vers le nouveau (RM-44).
        if (existing.status !== 'DRAFT') {
          await tx.slugRedirect.upsert({
            where: { entity_fromSlug: { entity: 'PRODUCT', fromSlug: existing.slug } },
            update: { productId: id },
            create: { entity: 'PRODUCT', fromSlug: existing.slug, productId: id },
          });
        }
      }
    });
  } catch (error) {
    return rethrowKnownErrors(error);
  }

  // Après la transaction : une panne de Cloudinary ne doit pas annuler l'enregistrement.
  const kept = new Set(data.images.map((image) => image.publicId));
  await deleteUnreferencedImages(existing.images.map((image) => image.publicId).filter((publicId) => !kept.has(publicId)));

  revalidateDresses([slug, existing.slug]);
  return { id, slug };
}

/**
 * Suppression définitive : seulement si la robe n'a JAMAIS été réservée ni bloquée. Sinon, on l'archive : la fiche disparaît du site, mais les
 * contrats, paiements et dates passés gardent leur référence (RM-04).
 */
export async function deleteDress(id: string): Promise<void> {
  const dress = await prisma.product.findFirst({
    where: { id, kind: 'RENTAL' },
    select: { slug: true, images: { select: { publicId: true } }, _count: { select: { reservationItems: true } } },
  });
  if (!dress) throw notFound();
  const blocked = await prisma.occupation.count({ where: { variant: { productId: id } } });
  if (dress._count.reservationItems > 0 || blocked > 0) {
    throw new HttpError(409, 'CONFLICT', 'Cette robe a déjà été réservée ou bloquée : archive-la plutôt que de la supprimer.');
  }

  try {
    await prisma.product.delete({ where: { id } });
  } catch (error) {
    return rethrowKnownErrors(error);
  }
  await deleteUnreferencedImages(dress.images.map((image) => image.publicId));
  revalidateDresses([dress.slug]);
}
