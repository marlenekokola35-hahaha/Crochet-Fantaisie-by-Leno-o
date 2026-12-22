import type { Garment } from '@/lib/shop/garment';
import { isNewProduct } from '@/lib/shop/product-display';
import { discounted } from '@/lib/shop/promotion';
import { getPromoPercent } from '@/server/services/promotion.service';
import { type Occupation } from '@/lib/rental/availability';
import { type DressAvailability, dressAvailability } from '@/lib/rental/current-availability';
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
  regularPrice24h?: number | null;
  image: { url: string; alt: string } | null;
  /** Prix d'achat (bouton « Acheter ») ; null = sur demande. */
  purchasePrice: number | null;
  /** Pastille de couleur (#RRGGBB), facultative. */
  colorHex: string | null;
  /** Collection de la robe (Soirée, Au crochet…). */
  category: { slug: string; name: string } | null;
  /** Réservée maintenant ? Sinon, quand redevient-elle libre ? */
  availability: DressAvailability;
  /** Jusqu'à 3 photos : le balayage des cartes (v0.47). `image` reste la première. */
  images?: Array<{ url: string; alt: string }>;
  /** Première publication il y a 30 jours ou moins : badge « Nouveau » (RM-39). */
  isNew?: boolean;
  /** Robe, chemise ou ensemble (absent = robe). */
  garment?: Garment;
  /** Tailles des exemplaires actifs (« 38 », « M »…) : filtre de la page collection. */
  sizeLabels?: string[];
}

/** Une carte de collection (accueil et page /collection) : nom, image, nombre de robes publiées. */
export interface CollectionCardData {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  count: number;
}

const OCCUPATION_SELECT = { startsAt: true, blockedUntil: true, reservationItem: { select: { reservation: { select: { status: true, holdUntil: true } } } } } as const;

/** Champs d'une carte de robe : les occupations en cours servent à calculer « Réservé » sans autre requête. */
const cardSelect = (now: Date) =>
  ({
    id: true, slug: true, name: true, reference: true, price24h: true, purchasePrice: true, colorHex: true, garment: true, publishedAt: true,
    category: { select: { slug: true, name: true } },
    images: { orderBy: { position: 'asc' }, take: 3, select: { url: true, alt: true } },
    variants: { where: { isActive: true }, orderBy: { position: 'asc' }, select: { label: true, occupations: { where: { releasedAt: null, blockedUntil: { gt: now } }, select: OCCUPATION_SELECT } } },
  }) as const;

interface OccupationRow {
  startsAt: Date;
  blockedUntil: Date;
  reservationItem: { reservation: { status: string; holdUntil: Date | null } } | null;
}

interface CardRow {
  id: string;
  slug: string;
  name: string;
  reference: string | null;
  price24h: number | null;
  purchasePrice: number | null;
  colorHex: string | null;
  garment: Garment;
  publishedAt: Date | null;
  category: { slug: string; name: string } | null;
  images: Array<{ url: string; alt: string }>;
  variants: Array<{ label: string; occupations: OccupationRow[] }>;
}

/** Seule une demande non confirmée expire (RM-13) ; une réservation confirmée ou un blocage n'a pas de fin anticipée. */
function toOccupation(row: OccupationRow): Occupation {
  const reservation = row.reservationItem?.reservation;
  const holdUntil = reservation && reservation.status === 'REQUESTED' && reservation.holdUntil ? reservation.holdUntil : null;
  return { startsAt: row.startsAt, endsAt: row.blockedUntil, holdUntil };
}

const promoPrice = (price: number | null, percent: number) => (price !== null && percent ? discounted(price, percent) : price);

function toCard(row: CardRow, now: Date, percent = 0): DressCardData {
  return {
    id: row.id, slug: row.slug, name: row.name, reference: row.reference, price24h: promoPrice(row.price24h, percent), regularPrice24h: percent ? row.price24h : null, image: row.images[0] ?? null,
    images: row.images, isNew: isNewProduct(row.publishedAt, now), garment: row.garment, sizeLabels: row.variants.map((variant) => variant.label),
    purchasePrice: row.purchasePrice, colorHex: row.colorHex, category: row.category,
    availability: dressAvailability(row.variants.map((variant) => variant.occupations.map(toOccupation)), now),
  };
}

/** Robes publiées de la collection, dans l'ordre choisi par Leno'o. `collectionSlug` : seulement celles de cette collection. */
export async function listPublicDresses(collectionSlug?: string, now: Date = new Date()): Promise<DressCardData[]> {
  const percent = await getPromoPercent();
  if (skipDatabase()) return [];
  const rows = await prisma.product.findMany({
    where: { ...RENTABLE, ...(collectionSlug ? { category: { slug: collectionSlug, isArchived: false } } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: cardSelect(now),
  });
  return rows.map((row) => toCard(row, now, percent));
}

/**
 * Collections visibles : les catégories actives qui contiennent au moins une robe publiée. L'image est celle choisie dans /admin/categories,
 * sinon la première photo d'une de leurs robes. Sans base ou en cas d'erreur : liste vide (l'accueil affiche alors les cartes par défaut).
 */
export async function listPublicCollections(): Promise<CollectionCardData[]> {
  if (skipDatabase()) return [];
  try {
    const rows = await prisma.category.findMany({
      where: { isArchived: false, products: { some: RENTABLE } },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: {
        id: true, slug: true, name: true, description: true, imageUrl: true,
        _count: { select: { products: { where: RENTABLE } } },
        products: { where: RENTABLE, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 1, select: { images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } } },
      },
    });
    return rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, description: row.description, imageUrl: row.imageUrl ?? row.products[0]?.images[0]?.url ?? null, count: row._count.products }));
  } catch {
    return [];
  }
}

/** Une collection par son lien (null si elle n'existe pas ou est archivée). */
export async function getPublicCollection(slug: string): Promise<{ slug: string; name: string; description: string | null } | null> {
  if (skipDatabase()) return null;
  return prisma.category.findFirst({ where: { slug, isArchived: false }, select: { slug: true, name: true, description: true } });
}

/**
 * Robes du bloc « collection » de l'accueil (CDC §17.2). Priorité aux robes que Leno'o a marquées « mises en avant » (`featured: true`,
 * donc le libellé « Les plus demandées » est SON choix) ; sinon les premières robes publiées (`featured: false`). Sans base ou en cas
 * d'erreur : liste vide, le bloc disparaît (la page d'accueil ne tombe jamais en erreur 500).
 */
export async function listHomeDresses(limit = 6): Promise<{ dresses: DressCardData[]; featured: boolean }> {
  const percent = await getPromoPercent();
  if (skipDatabase()) return { dresses: [], featured: false };
  const now = new Date();
  const order = [{ sortOrder: 'asc' }, { createdAt: 'asc' }] as const;
  try {
    const featuredRows = await prisma.product.findMany({ where: { ...RENTABLE, isFeatured: true }, orderBy: [...order], take: limit, select: cardSelect(now) });
    if (featuredRows.length > 0) return { dresses: featuredRows.map((row) => toCard(row, now, percent)), featured: true };
    const rows = await prisma.product.findMany({ where: RENTABLE, orderBy: [...order], take: limit, select: cardSelect(now) });
    return { dresses: rows.map((row) => toCard(row, now, percent)), featured: false };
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
  const percent = await getPromoPercent();
  if (skipDatabase()) return null;
  const until = new Date(now.getTime() + horizonDays * 86_400_000);
  const row = await prisma.product.findFirst({
    where: { slug, ...RENTABLE },
    select: {
      id: true, slug: true, name: true, reference: true, price24h: true, purchasePrice: true, colorHex: true, category: { select: { slug: true, name: true } }, description: true, careInstructions: true, occasions: true,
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
  const sizes: DressSize[] = row.variants.map((variant) => ({
    id: variant.id, label: variant.label, size: variant.size, isAdjustable: variant.isAdjustable, bufferHours: variant.bufferHours, measurements: toMeasurements(variant.measurements),
    occupations: variant.occupations.map((occupation) => {
      const reservation = occupation.reservationItem?.reservation;
      // Seule une demande non confirmée expire (RM-13) ; une réservation confirmée ou un blocage n'a pas de fin anticipée.
      const holdUntil = reservation && reservation.status === 'REQUESTED' && reservation.holdUntil ? reservation.holdUntil.toISOString() : null;
      return { startsAt: occupation.startsAt.toISOString(), endsAt: occupation.blockedUntil.toISOString(), holdUntil };
    }),
  }));
  const availability = dressAvailability(
    sizes.map((size) => size.occupations.map((occupation): Occupation => ({ startsAt: new Date(occupation.startsAt), endsAt: new Date(occupation.endsAt), holdUntil: occupation.holdUntil ? new Date(occupation.holdUntil) : null }))),
    now,
  );
  return {
    id: row.id, slug: row.slug, name: row.name, reference: row.reference, price24h: promoPrice(row.price24h, percent), regularPrice24h: percent ? row.price24h : null, image: row.images[0] ?? null,
    purchasePrice: row.purchasePrice, colorHex: row.colorHex, category: row.category, availability,
    description: row.description, careInstructions: row.careInstructions, occasions: row.occasions,
    pricePerExtraDay: promoPrice(row.pricePerExtraDay, percent), pricePhotoShoot: row.pricePhotoShoot, pricePhotoHalfDay: row.pricePhotoHalfDay, pricePhotoExtraHour: row.pricePhotoExtraHour,
    depositAmount: row.depositAmount, images: row.images, seoTitle: row.seoTitle, metaDescription: row.metaDescription,
    sizes,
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
