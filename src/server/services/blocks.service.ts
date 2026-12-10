import { Prisma } from '@prisma/client';
import { BLOCK_REASON_LABELS, MAX_BLOCK_DAYS, blockWindow, buildPlanning, daysInMonth, monthKey, shiftMonth, type BlockReason, type PlanningOccupation } from '@/lib/rental/desk/planning';
import type { PlanningView } from '@/lib/rental/desk/views';
import { DAY_MS } from '@/lib/rental/rules';
import { parseDay } from '@/lib/rental/request';
import type { BlockInput } from '@/lib/validation/block.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { logInfo } from '@/server/logger';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';
import { isExclusionViolation, releaseExpiredHolds } from '@/server/services/reservations.service';

// Planning et blocages manuels (CDC §7.1, §19.2, RM-11). Un blocage est une occupation de type BLOCK : il passe par la MÊME contrainte
// d'exclusion que les réservations, donc la base refuse qu'il chevauche une location, même sous deux gestes simultanés.

const WEEKDAY_LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const;
const MONTH_LABEL = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const PLANNING_MAX_ROWS = 200;

export async function getPlanningView(year: number, monthIndex: number, now: Date = new Date()): Promise<PlanningView> {
  const monthStart = new Date(Date.UTC(year, monthIndex, 1));
  const count = daysInMonth(year, monthIndex);
  const monthEnd = new Date(monthStart.getTime() + count * DAY_MS);
  const overlap = { releasedAt: null, startsAt: { lt: monthEnd }, blockedUntil: { gt: monthStart } } satisfies Prisma.OccupationWhereInput;

  // Les exemplaires actifs, plus ceux (inactifs : sur mesure en confection) qui ont une occupation ce mois-ci.
  const variants = await prisma.productVariant.findMany({
    where: { product: { kind: 'RENTAL', status: { not: 'ARCHIVED' } }, OR: [{ isActive: true }, { occupations: { some: overlap } }] },
    orderBy: [{ product: { name: 'asc' } }, { position: 'asc' }, { createdAt: 'asc' }],
    take: PLANNING_MAX_ROWS,
    select: { id: true, label: true, size: true, isActive: true, product: { select: { name: true, reference: true } } },
  });
  const ids = variants.map((variant) => variant.id);
  const occupations = ids.length
    ? await prisma.occupation.findMany({
        where: { variantId: { in: ids }, ...overlap },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          variantId: true,
          startsAt: true,
          blockedUntil: true,
          type: true,
          reason: true,
          reservationItem: { select: { reservation: { select: { id: true, reference: true, status: true } } } },
        },
      })
    : [];

  const planning: PlanningOccupation[] = occupations.map((occupation) => ({
    id: occupation.id,
    variantId: occupation.variantId,
    startsAt: occupation.startsAt,
    blockedUntil: occupation.blockedUntil,
    type: occupation.type,
    reservationId: occupation.reservationItem?.reservation.id ?? null,
    reservationReference: occupation.reservationItem?.reservation.reference ?? null,
    reservationStatus: occupation.reservationItem?.reservation.status ?? null,
    reason: occupation.reason,
  }));
  const rows = buildPlanning({ year, monthIndex, variantIds: ids, occupations: planning });
  const previous = shiftMonth(year, monthIndex, -1);
  const next = shiftMonth(year, monthIndex, 1);
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;

  return {
    month: monthKey(year, monthIndex),
    label: MONTH_LABEL.format(monthStart),
    previous: monthKey(previous.year, previous.monthIndex),
    next: monthKey(next.year, next.monthIndex),
    days: Array.from({ length: count }, (_, index) => {
      const date = new Date(monthStart.getTime() + index * DAY_MS);
      const weekday = date.getUTCDay();
      return { day: index + 1, letter: WEEKDAY_LETTERS[weekday] as string, weekend: weekday === 0 || weekday === 6, today: date.getTime() === today };
    }),
    rows: rows.map((row) => {
      const variant = variants.find((entry) => entry.id === row.variantId);
      return {
        variantId: row.variantId,
        productName: variant?.product.name ?? '',
        productReference: variant?.product.reference ?? null,
        size: variant?.size ?? null,
        active: variant?.isActive ?? true,
        cells: row.cells,
      };
    }),
    occupations: Object.fromEntries(
      planning.map((occupation) => [
        occupation.id,
        {
          id: occupation.id,
          type: occupation.type,
          reservationId: occupation.reservationId,
          reference: occupation.reservationReference,
          status: occupation.reservationStatus,
          reason: occupation.reason,
          startsAt: occupation.startsAt.toISOString(),
          blockedUntil: occupation.blockedUntil.toISOString(),
        },
      ]),
    ),
    variants: variants.filter((variant) => variant.isActive).map((variant) => ({ id: variant.id, label: `${variant.product.name}${variant.size ? ` — taille ${variant.size}` : ''}` })),
  };
}

const datesTaken = (detail = ''): HttpError => new HttpError(409, 'CONFLICT', `Cet exemplaire est déjà pris sur ces dates${detail}. Choisis d’autres jours.`);

/** Bloque un exemplaire du premier au dernier jour inclus (entretien, retouche, confection, usage personnel). */
export async function createBlock(input: BlockInput, admin: unknown, now: Date = new Date()): Promise<{ id: string }> {
  const start = parseDay(input.startDay);
  const end = parseDay(input.endDay);
  if (!start || !end) throw new HttpError(422, 'VALIDATION_ERROR', 'Dates invalides.', { fields: { startDay: ['Date invalide.'] } });
  const window = blockWindow(start, end);
  if (!window) {
    const message = end.getTime() < start.getTime() ? 'Le dernier jour doit être après le premier.' : `Un blocage dure ${MAX_BLOCK_DAYS} jours au maximum.`;
    throw new HttpError(422, 'VALIDATION_ERROR', message, { fields: { endDay: [message] } });
  }
  if (window.blockedUntil.getTime() <= now.getTime()) throw new HttpError(422, 'VALIDATION_ERROR', 'Ce blocage est déjà passé.', { fields: { endDay: ['Ce blocage est déjà passé.'] } });

  try {
    return await prisma.$transaction(
      async (tx) => {
        const variant = await tx.productVariant.findFirst({ where: { id: input.variantId, product: { kind: 'RENTAL' } }, select: { id: true, product: { select: { name: true } }, size: true } });
        if (!variant) throw new HttpError(404, 'NOT_FOUND', 'Exemplaire introuvable.', { fields: { variantId: ['Exemplaire introuvable.'] } });

        // Une demande non payée dont le blocage est échu ne doit pas empêcher de bloquer ces dates.
        await releaseExpiredHolds(tx, now, [variant.id]);
        const clash = await tx.occupation.findFirst({
          where: { variantId: variant.id, releasedAt: null, startsAt: { lt: window.blockedUntil }, blockedUntil: { gt: window.startsAt } },
          select: { type: true, reservationItem: { select: { reservation: { select: { reference: true } } } } },
        });
        if (clash) throw datesTaken(clash.reservationItem ? ` (${clash.reservationItem.reservation.reference})` : ' (autre blocage)');

        const reason = BLOCK_REASON_LABELS[input.reason as BlockReason];
        const created = await tx.occupation.create({
          data: { variantId: variant.id, startsAt: window.startsAt, blockedUntil: window.blockedUntil, type: 'BLOCK', reason: input.note ? `${reason} — ${input.note}` : reason },
          select: { id: true },
        });
        const actorId = await resolveActor(tx, admin);
        await recordAudit(tx, 'block.create', actorId, { variant: `${variant.product.name}${variant.size ? ` (${variant.size})` : ''}`, from: input.startDay, to: input.endDay, reason });
        return created;
      },
      { maxWait: 5_000, timeout: 15_000 },
    );
  } catch (error) {
    if (isExclusionViolation(error)) throw datesTaken();
    throw error;
  }
}

/** Libère un blocage : la ligne est conservée pour l'historique mais les dates redeviennent libres. */
export async function releaseBlock(id: string, admin: unknown, now: Date = new Date()): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const block = await tx.occupation.findUnique({ where: { id }, select: { id: true, type: true, releasedAt: true, reason: true, startsAt: true, blockedUntil: true } });
    if (!block || block.type !== 'BLOCK') throw new HttpError(404, 'NOT_FOUND', 'Blocage introuvable.');
    if (block.releasedAt) return;
    await tx.occupation.update({ where: { id }, data: { releasedAt: now } });
    await recordAudit(tx, 'block.delete', await resolveActor(tx, admin), { id, reason: block.reason ?? null, from: block.startsAt.toISOString(), to: block.blockedUntil.toISOString() });
  });
  logInfo('block.released', { id });
}
