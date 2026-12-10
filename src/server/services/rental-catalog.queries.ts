import { DEFAULT_RENTAL_SETTINGS, type RentalSettings } from '@/lib/rental/rules';
import { prisma } from '@/server/db';

// Lectures publiques de la location (CDC §17.3, §17.4). Rien de ce qui est interne n'en sort : ni la valeur de remplacement,
// ni les numéros de paiement, ni l'identité d'une autre cliente (RM-14, RM-26).

const skipDatabase = () => process.env.SKIP_DB_AT_BUILD === '1';
const RENTABLE = { status: 'PUBLISHED', kind: 'RENTAL' } as const;

export interface DressCardData {
  id: string;
  slug: string;
  name: string;
  reference: string | null;
  price24h: number | null;
  image: { url: string; alt: string } | null;
}

export async function listPublicDresses(): Promise<DressCardData[]> {
  if (skipDatabase()) return [];
  const rows = await prisma.product.findMany({
    where: RENTABLE,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, slug: true, name: true, reference: true, price24h: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } } },
  });
  return rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, reference: row.reference, price24h: row.price24h, image: row.images[0] ?? null }));
}

const HOME_CARD_SELECT = { id: true, slug: true, name: true, reference: true, price24h: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } } } as const;
const HOME_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }] as const;

/**
 * Robes du bloc « collection » de l'accueil (CDC §17.2). Priorité aux robes que Leno'o a marquées « mises en avant » (`featured: true`,
 * donc le libellé « Les plus demandées » est SON choix) ; sinon les premières robes publiées (`featured: false`). Sans base ou en cas
 * d'erreur : liste vide, le bloc disparaît (la page d'accueil ne tombe jamais en erreur 500).
 */
export async function listHomeDresses(limit = 6): Promise<{ dresses: DressCardData[]; featured: boolean }> {
  if (skipDatabase()) return { dresses: [], featured: false };
  const toCard = (row: { id: string; slug: string; name: string; reference: string | null; price24h: number | null; images: Array<{ url: string; alt: string }> }): DressCardData => ({
    id: row.id, slug: row.slug, name: row.name, reference: row.reference, price24h: row.price24h, image: row.images[0] ?? null,
  });
  try {
    const featuredRows = await prisma.product.findMany({ where: { ...RENTABLE, isFeatured: true }, orderBy: [...HOME_ORDER], take: limit, select: HOME_CARD_SELECT });
    if (featuredRows.length > 0) return { dresses: featuredRows.map(toCard), featured: true };
    const rows = await prisma.product.findMany({ where: RENTABLE, orderBy: [...HOME_ORDER], take: limit, select: HOME_CARD_SELECT });
    return { dresses: rows.map(toCard), featured: false };
  } catch {
    return { dresses: [], featured: false };
  }
}

/** Plage occupée envoyée au navigateur (dates en ISO). `holdUntil` : fin de l'occupation d'une demande non confirmée (RM-13). */
export interface SerializedOccupation {
  startsAt: string;
  endsAt: string;
  holdUntil: string | null;
}

export interface DressSize {
  id: string;
  label: string;
  size: string | null;
  isAdjustable: boolean;
  bufferHours: number;
  measurements: Record<string, string | number> | null;
  occupations: SerializedOccupation[];
}

export interface DressPageData extends DressCardData {
  description: string;
  careInstructions: string | null;
  occasions: string[];
  pricePerExtraDay: number | null;
  pricePhotoShoot: number | null;
  pricePhotoHalfDay: number | null;
  pricePhotoExtraHour: number | null;
  depositAmount: number | null;
  images: { url: string; alt: string }[];
  sizes: DressSize[];
  seoTitle: string | null;
  metaDescription: string | null;
}

function toMeasurements(value: unknown): Record<string, string | number> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>).filter((entry): entry is [string, string | number] => typeof entry[1] === 'string' || typeof entry[1] === 'number');
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

/** Fiche d'une robe avec, pour chaque taille, les plages occupées du jour à `horizonDays` jours (occupations libérées exclues). */
export async function getPublicDress(slug: string, now: Date = new Date(), horizonDays = 400): Promise<DressPageData | null> {
  if (skipDatabase()) return null;
  const until = new Date(now.getTime() + horizonDays * 86_400_000);
  const row = await prisma.product.findFirst({
    where: { slug, ...RENTABLE },
    select: {
      id: true, slug: true, name: true, reference: true, price24h: true, description: true, careInstructions: true, occasions: true,
      pricePerExtraDay: true, pricePhotoShoot: true, pricePhotoHalfDay: true, pricePhotoExtraHour: true, depositAmount: true, seoTitle: true, metaDescription: true,
      images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
      variants: {
        where: { isActive: true },
        orderBy: { position: 'asc' },
        select: {
          id: true, label: true, size: true, isAdjustable: true, bufferHours: true, measurements: true,
          occupations: {
            where: { releasedAt: null, blockedUntil: { gt: now }, startsAt: { lt: until } },
            orderBy: { startsAt: 'asc' },
            select: { startsAt: true, blockedUntil: true, reservationItem: { select: { reservation: { select: { status: true, holdUntil: true } } } } },
          },
        },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.id, slug: row.slug, name: row.name, reference: row.reference, price24h: row.price24h, image: row.images[0] ?? null,
    description: row.description, careInstructions: row.careInstructions, occasions: row.occasions,
    pricePerExtraDay: row.pricePerExtraDay, pricePhotoShoot: row.pricePhotoShoot, pricePhotoHalfDay: row.pricePhotoHalfDay, pricePhotoExtraHour: row.pricePhotoExtraHour,
    depositAmount: row.depositAmount, images: row.images, seoTitle: row.seoTitle, metaDescription: row.metaDescription,
    sizes: row.variants.map((variant) => ({
      id: variant.id, label: variant.label, size: variant.size, isAdjustable: variant.isAdjustable, bufferHours: variant.bufferHours, measurements: toMeasurements(variant.measurements),
      occupations: variant.occupations.map((occupation) => {
        const reservation = occupation.reservationItem?.reservation;
        // Seule une demande non confirmée expire (RM-13) ; une réservation confirmée ou un blocage n'a pas de fin anticipée.
        const holdUntil = reservation && reservation.status === 'REQUESTED' && reservation.holdUntil ? reservation.holdUntil.toISOString() : null;
        return { startsAt: occupation.startsAt.toISOString(), endsAt: occupation.blockedUntil.toISOString(), holdUntil };
      }),
    })),
  };
}

/** Réglages de location (valeurs par défaut du moteur si la base n'est pas joignable ou pas encore migrée). */
export async function getRentalSettings(): Promise<RentalSettings> {
  if (skipDatabase()) return DEFAULT_RENTAL_SETTINGS;
  const row = await prisma.storeSettings.findUnique({
    where: { id: 'singleton' },
    select: { downPaymentPercent: true, cancelRefundPercent: true, latePenaltyPercent: true, minLeadDaysAvailable: true, minLeadDaysCustom: true, depositDueDaysAvailable: true, depositDueDaysCustom: true, holdHours: true, creationAdvancePercent: true },
  });
  return row ? { ...DEFAULT_RENTAL_SETTINGS, ...row, bufferHours: DEFAULT_RENTAL_SETTINGS.bufferHours } : DEFAULT_RENTAL_SETTINGS;
}
