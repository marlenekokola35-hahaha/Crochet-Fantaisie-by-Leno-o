import { revenueBetween, type DatedLedgerLine } from '@/lib/rental/desk/ledger';
import { monthRange, todayRange, isReturnLate } from '@/lib/rental/desk/today';
import type { TodayBlockView, TodayReservationView, TodayView } from '@/lib/rental/desk/views';
import { prisma } from '@/server/db';

// Écran « Aujourd'hui » (CDC §7.1, §19.1) : tout ce qui demande une action de Leno'o, du plus urgent au moins urgent, sur un écran de téléphone.
// Les statuts de paiement et de caution lus ici sont les colonnes recalculées à chaque écriture (reservations-admin.service : syncDerived).

const LIST_LIMIT = 8;

const SELECT = {
  id: true,
  reference: true,
  pickupAt: true,
  returnAt: true,
  holdUntil: true,
  depositDueAt: true,
  depositRefundDueAt: true,
  customer: { select: { fullName: true } },
  items: { orderBy: { id: 'asc' }, select: { nameSnapshot: true, sizeSnapshot: true } },
} as const;

type Row = {
  id: string;
  reference: string;
  pickupAt: Date;
  returnAt: Date;
  holdUntil: Date | null;
  depositDueAt: Date | null;
  depositRefundDueAt: Date | null;
  customer: { fullName: string };
  items: Array<{ nameSnapshot: string; sizeSnapshot: string | null }>;
};

const dresses = (row: Row): string => row.items.map((item) => `${item.nameSnapshot}${item.sizeSnapshot ? ` (${item.sizeSnapshot})` : ''}`).join(', ');

function block(rows: Row[], count: number, pick: (row: Row) => { at: Date | null; detail?: string | null }): TodayBlockView {
  return {
    count,
    items: rows.map<TodayReservationView>((row) => {
      const { at, detail } = pick(row);
      return { id: row.id, reference: row.reference, customerName: row.customer.fullName, dresses: dresses(row), at: at ? at.toISOString() : null, detail: detail ?? null };
    }),
  };
}

export async function getTodayView(now: Date = new Date()): Promise<TodayView> {
  const day = todayRange(now);
  const month = monthRange(now);
  const common = { select: SELECT, take: LIST_LIMIT } as const;

  const where = {
    requests: { status: 'REQUESTED' as const },
    balances: { status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY'] as ('CONFIRMED' | 'IN_PRODUCTION' | 'READY')[] }, paymentStatus: { in: ['DOWN_PAYMENT_DUE', 'DOWN_PAYMENT_RECEIVED'] as ('DOWN_PAYMENT_DUE' | 'DOWN_PAYMENT_RECEIVED')[] } },
    deposits: { status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY'] as ('CONFIRMED' | 'IN_PRODUCTION' | 'READY')[] }, depositStatus: 'EXPECTED' as const },
    deliveriesToday: { status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY'] as ('CONFIRMED' | 'IN_PRODUCTION' | 'READY')[] }, pickupAt: { gte: day.from, lt: day.to } },
    returnsToday: { status: 'PICKED_UP' as const, returnAt: { gte: day.from, lt: day.to } },
    lateReturns: { status: 'PICKED_UP' as const, returnAt: { lt: now } },
    inspections: { status: 'RETURNED' as const, settlementValidatedAt: null },
    refunds: { status: 'RETURNED' as const, settlementValidatedAt: { not: null }, depositStatus: 'RECEIVED' as const },
  };

  const [requests, balances, deposits, deliveriesToday, returnsToday, lateReturns, inspections, refunds, counts, creations, creationCount, monthLines] = await Promise.all([
    prisma.reservation.findMany({ where: where.requests, orderBy: { createdAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.balances, orderBy: { pickupAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.deposits, orderBy: { depositDueAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.deliveriesToday, orderBy: { pickupAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.returnsToday, orderBy: { returnAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.lateReturns, orderBy: { returnAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.inspections, orderBy: { returnedAt: 'asc' }, ...common }),
    prisma.reservation.findMany({ where: where.refunds, orderBy: { depositRefundDueAt: 'asc' }, ...common }),
    Promise.all((Object.keys(where) as Array<keyof typeof where>).map(async (key) => [key, await prisma.reservation.count({ where: where[key] })] as const)),
    prisma.creationOrder.findMany({
      where: { status: { in: ['REQUESTED', 'ADVANCE_RECEIVED', 'IN_PRODUCTION', 'VIDEO_SENT', 'BALANCE_RECEIVED'] } },
      orderBy: { createdAt: 'asc' },
      take: LIST_LIMIT,
      select: { id: true, reference: true, title: true, status: true, promisedAt: true, customer: { select: { fullName: true } } },
    }),
    prisma.creationOrder.count({ where: { status: { in: ['REQUESTED', 'ADVANCE_RECEIVED', 'IN_PRODUCTION', 'VIDEO_SENT', 'BALANCE_RECEIVED'] } } }),
    // Chiffre d'affaires du mois (hors caution, RM-25) : on rejoue TOUTES les lignes des réservations qui ont bougé ce mois-ci.
    prisma.reservation.findMany({
      where: { payments: { some: { voidedAt: null, receivedAt: { gte: month.from, lt: month.to } } } },
      select: { payments: { select: { kind: true, amount: true, receivedAt: true, voidedAt: true } } },
      take: 500,
    }),
  ]);

  const count = Object.fromEntries(counts) as Record<keyof typeof where, number>;
  const ledgers: DatedLedgerLine[][] = monthLines.map((reservation) => reservation.payments.map((payment) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null, receivedAt: payment.receivedAt })));

  return {
    generatedAt: now.toISOString(),
    requests: block(requests, count.requests, (row) => ({ at: row.holdUntil, detail: 'acompte attendu' })),
    balances: block(balances, count.balances, (row) => ({ at: row.pickupAt, detail: 'solde à recevoir avant la livraison' })),
    deposits: block(deposits, count.deposits, (row) => ({ at: row.depositDueAt, detail: 'caution attendue' })),
    deliveriesToday: block(deliveriesToday, count.deliveriesToday, (row) => ({ at: row.pickupAt })),
    returnsToday: block(returnsToday, count.returnsToday, (row) => ({ at: row.returnAt })),
    lateReturns: block(lateReturns, count.lateReturns, (row) => ({ at: row.returnAt, detail: isReturnLate('PICKED_UP', row.returnAt, now) ? 'retour dépassé' : null })),
    inspections: block(inspections, count.inspections, () => ({ at: null, detail: 'contrôle et décompte à faire' })),
    refunds: block(refunds, count.refunds, (row) => ({ at: row.depositRefundDueAt, detail: 'caution à rendre' })),
    creations: {
      count: creationCount,
      items: creations.map((order) => ({ id: order.id, reference: order.reference, customerName: order.customer.fullName, dresses: order.title, at: order.promisedAt ? order.promisedAt.toISOString() : null, detail: order.status })),
    },
    monthRevenue: revenueBetween(ledgers, month.from, month.to),
  };
}

