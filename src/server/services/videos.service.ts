import type { Prisma } from '@prisma/client';
import { VIDEO_LIMITS, VIDEO_SLOT_LABELS, type VideoSlotValue } from '@/lib/constants/video';
import { cloudinaryVideoUrl } from '@/lib/cloudinary-url';
import { providerLabel } from '@/lib/video-link';
import { toPublicVideos, type PublicVideo } from '@/lib/video-view';
import type { VideoData, VideoUpdatePayload } from '@/lib/validation/video.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { deleteCloudinaryAssets, getCloudinaryConfig, isOwnCloudinaryVideo } from '@/server/integrations/cloudinary';
import { resolveVideoLink } from '@/server/integrations/video-link';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';
import { revalidateVideos } from '@/server/services/catalog-cache';

// Vidéos et liens (lot D). Deux sources : un fichier envoyé chez Cloudinary (le navigateur l'envoie directement, le serveur vérifie qu'il vient bien
// de NOTRE dossier) ou un lien (analysé par le serveur, lien court TikTok suivi avec garde-fous). Quatre emplacements : héros de l'accueil, galerie de
// l'accueil, fiche d'une robe, commande de création (jamais publique).

const skipDatabase = () => process.env.SKIP_DB_AT_BUILD === '1';
const ROW_SELECT = { id: true, slot: true, source: true, provider: true, title: true, url: true, publicId: true, externalId: true, productId: true, creationOrderId: true, position: true, isPublished: true, createdAt: true } as const;
const PUBLIC_ORDER = [{ position: 'asc' }, { createdAt: 'desc' }] as const;

// ---------------------------------------------------------------------------
// Lectures publiques : jamais d'erreur visible (sans base ou en panne, le bloc disparaît)
// ---------------------------------------------------------------------------

export interface HomeVideos {
  /** Fond du héros : la première vidéo publiée (un fichier). */
  hero: PublicVideo | null;
  gallery: PublicVideo[];
}

export async function getHomeVideos(): Promise<HomeVideos> {
  if (skipDatabase()) return { hero: null, gallery: [] };
  try {
    const [heroRows, galleryRows] = await Promise.all([
      prisma.siteVideo.findMany({ where: { slot: 'HOME_HERO', isPublished: true, source: 'UPLOAD' }, orderBy: [...PUBLIC_ORDER], take: VIDEO_LIMITS.HOME_HERO, select: { id: true, title: true, source: true, provider: true, url: true, externalId: true } }),
      prisma.siteVideo.findMany({ where: { slot: 'HOME_GALLERY', isPublished: true }, orderBy: [...PUBLIC_ORDER], take: VIDEO_LIMITS.HOME_GALLERY, select: { id: true, title: true, source: true, provider: true, url: true, externalId: true } }),
    ]);
    // Le héros est plein écran : largeur plus grande que dans une carte.
    return { hero: toPublicVideos(heroRows, 1280)[0] ?? null, gallery: toPublicVideos(galleryRows) };
  } catch {
    return { hero: null, gallery: [] };
  }
}

export async function getDressVideos(productId: string): Promise<PublicVideo[]> {
  if (skipDatabase()) return [];
  try {
    const rows = await prisma.siteVideo.findMany({ where: { slot: 'DRESS', productId, isPublished: true }, orderBy: [...PUBLIC_ORDER], take: VIDEO_LIMITS.DRESS, select: { id: true, title: true, source: true, provider: true, url: true, externalId: true } });
    return toPublicVideos(rows);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Lectures du back-office
// ---------------------------------------------------------------------------

export interface AdminVideoView {
  id: string;
  slot: VideoSlotValue;
  source: 'UPLOAD' | 'LINK';
  provider: string;
  providerName: string;
  title: string;
  url: string;
  /** Adresse à envoyer à une cliente : le fichier allégé pour un téléphone, ou le lien d'origine. */
  shareUrl: string;
  productId: string | null;
  productName: string | null;
  creationOrderId: string | null;
  creationReference: string | null;
  position: number;
  isPublished: boolean;
  createdAt: string;
  /** Même rendu que sur le site : le back-office montre ce que verra la visiteuse (null si l'adresse ne passe pas les contrôles). */
  preview: PublicVideo | null;
}

export interface VideoFilter {
  slot?: VideoSlotValue;
  productId?: string;
  creationOrderId?: string;
}

export async function listAdminVideos(filter: VideoFilter = {}): Promise<AdminVideoView[]> {
  const rows = await prisma.siteVideo.findMany({
    where: { ...(filter.slot ? { slot: filter.slot } : {}), ...(filter.productId ? { productId: filter.productId } : {}), ...(filter.creationOrderId ? { creationOrderId: filter.creationOrderId } : {}) },
    orderBy: [{ slot: 'asc' }, ...PUBLIC_ORDER],
    take: 200,
    select: { ...ROW_SELECT, product: { select: { name: true } }, creationOrder: { select: { reference: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    slot: row.slot,
    source: row.source,
    provider: row.provider,
    providerName: providerLabel(row.provider, row.url),
    title: row.title,
    url: row.url,
    shareUrl: row.source === 'UPLOAD' ? cloudinaryVideoUrl(row.url, 720) : row.url,
    productId: row.productId,
    productName: row.product?.name ?? null,
    creationOrderId: row.creationOrderId,
    creationReference: row.creationOrder?.reference ?? null,
    position: row.position,
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    preview: toPublicVideos([row], row.slot === 'HOME_HERO' ? 1280 : 960)[0] ?? null,
  }));
}

/** Choix proposés par l'écran « Vidéos » : les robes de location (hors archivées). */
export async function listVideoDressOptions(): Promise<Array<{ id: string; name: string }>> {
  return prisma.product.findMany({ where: { kind: 'RENTAL', status: { not: 'ARCHIVED' } }, orderBy: [{ name: 'asc' }], take: 200, select: { id: true, name: true } });
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

const scopeOf = (slot: VideoSlotValue, productId: string | null, creationOrderId: string | null) => ({ slot, productId, creationOrderId });

export async function createVideo(data: VideoData, admin: unknown): Promise<{ id: string }> {
  const productId = data.productId ?? null;
  const creationOrderId = data.creationOrderId ?? null;

  // Cible : la robe ou la commande doit exister.
  let productSlug: string | null = null;
  if (data.slot === 'DRESS') {
    const product = await prisma.product.findFirst({ where: { id: productId ?? '', kind: 'RENTAL' }, select: { slug: true } });
    if (!product) throw new HttpError(404, 'NOT_FOUND', 'Cette robe n’existe plus.');
    productSlug = product.slug;
  }
  if (data.slot === 'CREATION') {
    const order = await prisma.creationOrder.findUnique({ where: { id: creationOrderId ?? '' }, select: { id: true } });
    if (!order) throw new HttpError(404, 'NOT_FOUND', 'Cette commande de création n’existe plus.');
  }

  // Source : un fichier de NOTRE Cloudinary, ou un lien que le serveur a lu lui-même.
  let stored: { source: 'UPLOAD' | 'LINK'; provider: 'CLOUDINARY' | 'YOUTUBE' | 'TIKTOK' | 'INSTAGRAM' | 'OTHER'; url: string; publicId: string | null; externalId: string | null };
  if (data.source === 'UPLOAD') {
    const upload = data.upload;
    if (!upload) throw new HttpError(422, 'VALIDATION_ERROR', 'Envoie d’abord le fichier vidéo.');
    const { cloudName } = getCloudinaryConfig();
    if (!isOwnCloudinaryVideo(upload, cloudName)) throw new HttpError(422, 'VALIDATION_ERROR', 'Ce fichier ne vient pas de ton espace d’envoi. Envoie-le de nouveau.');
    stored = { source: 'UPLOAD', provider: 'CLOUDINARY', url: upload.url, publicId: upload.publicId, externalId: null };
  } else {
    const resolved = await resolveVideoLink(data.link ?? '');
    if (resolved.kind === 'error') throw new HttpError(422, 'VALIDATION_ERROR', resolved.message, { fields: { link: [resolved.message] } });
    stored = { source: 'LINK', provider: resolved.link.provider, url: resolved.link.canonicalUrl, publicId: null, externalId: resolved.link.externalId };
  }

  const scope = scopeOf(data.slot, productId, creationOrderId);
  const actorId = await resolveActor(prisma, admin);
  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.siteVideo.count({ where: scope });
    if (existing >= VIDEO_LIMITS[data.slot]) {
      throw new HttpError(409, 'CONFLICT', `${VIDEO_LIMITS[data.slot]} vidéo(s) au maximum pour « ${VIDEO_SLOT_LABELS[data.slot]} ». Retire-en une avant d’en ajouter.`);
    }
    const last = await tx.siteVideo.findFirst({ where: scope, orderBy: { position: 'desc' }, select: { position: true } });
    const row = await tx.siteVideo.create({
      data: {
        ...scope,
        source: stored.source,
        provider: stored.provider,
        title: data.title,
        url: stored.url,
        publicId: stored.publicId,
        externalId: stored.externalId,
        position: (last?.position ?? -1) + 1,
        // Une vidéo de commande de création n'est jamais publique : elle reste « publiée » pour l'écran, sans jamais sortir sur le site.
        isPublished: data.slot === 'CREATION' ? true : data.isPublished,
      },
      select: { id: true },
    });
    await recordAudit(tx, 'video.added', actorId, { slot: data.slot, source: stored.source, provider: stored.provider });
    return row;
  });
  revalidateVideos(productSlug ? [productSlug] : []);
  return created;
}

async function slugOfVideoTarget(row: { slot: VideoSlotValue; productId: string | null }): Promise<string | null> {
  if (row.slot !== 'DRESS' || !row.productId) return null;
  const product = await prisma.product.findUnique({ where: { id: row.productId }, select: { slug: true } });
  return product?.slug ?? null;
}

export async function updateVideo(id: string, patch: VideoUpdatePayload): Promise<void> {
  const row = await prisma.siteVideo.findUnique({ where: { id }, select: { id: true, slot: true, productId: true } });
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Cette vidéo n’existe plus.');
  const data: Prisma.SiteVideoUpdateInput = {};
  if (patch.title !== undefined) data.title = patch.title;
  // Une vidéo de commande de création n'a pas d'état « publié ».
  if (patch.isPublished !== undefined && row.slot !== 'CREATION') data.isPublished = patch.isPublished;
  await prisma.siteVideo.update({ where: { id }, data });
  revalidateVideos([await slugOfVideoTarget(row)]);
}

/** Échange la place de la vidéo avec sa voisine du même emplacement (et de la même robe ou commande). */
export async function moveVideo(id: string, direction: 'up' | 'down'): Promise<void> {
  const row = await prisma.siteVideo.findUnique({ where: { id }, select: { id: true, slot: true, productId: true, creationOrderId: true } });
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Cette vidéo n’existe plus.');
  await prisma.$transaction(async (tx) => {
    const siblings = await tx.siteVideo.findMany({ where: scopeOf(row.slot, row.productId, row.creationOrderId), orderBy: [...PUBLIC_ORDER], select: { id: true } });
    const index = siblings.findIndex((sibling) => sibling.id === id);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index === -1 || target < 0 || target >= siblings.length) return;
    // On réécrit toutes les positions : deux vidéos peuvent partager la même (créées à la même seconde) et un simple échange ne les départagerait pas.
    const ordered = siblings.map((sibling) => sibling.id);
    const [moved] = ordered.splice(index, 1);
    if (moved) ordered.splice(target, 0, moved);
    for (const [position, videoId] of ordered.entries()) await tx.siteVideo.update({ where: { id: videoId }, data: { position } });
  });
  revalidateVideos([await slugOfVideoTarget(row)]);
}

export async function deleteVideo(id: string, admin: unknown): Promise<void> {
  const row = await prisma.siteVideo.findUnique({ where: { id }, select: { id: true, slot: true, source: true, provider: true, publicId: true, productId: true } });
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Cette vidéo n’existe plus.');
  const slug = await slugOfVideoTarget(row);
  const actorId = await resolveActor(prisma, admin);
  await prisma.$transaction(async (tx) => {
    await tx.siteVideo.delete({ where: { id } });
    await recordAudit(tx, 'video.removed', actorId, { slot: row.slot, source: row.source, provider: row.provider });
  });
  // Au mieux : si Cloudinary ne répond pas, la vidéo a disparu du site de toute façon.
  if (row.source === 'UPLOAD' && row.publicId) await deleteCloudinaryAssets([row.publicId], 'video');
  revalidateVideos([slug]);
}
