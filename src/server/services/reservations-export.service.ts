import { EXPORT_MAX_DAYS, EXPORT_MAX_ROWS } from '@/lib/constants/reservation-admin';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { buildReservationExport, exportFilename, exportWindow, periodLabel, type ExportFormat, type ExportReservationInput, type ExportScope } from '@/lib/rental/desk/export';
import { prisma } from '@/server/db';
import { renderReservationsPdf } from '@/server/export/pdf';
import { buildXlsx } from '@/server/export/xlsx';
import { HttpError } from '@/server/http';
import { logInfo } from '@/server/logger';
import { assertOwner } from '@/server/services/rental-access';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';

// Export des réservations sur une période, en Excel et en PDF (CDC D-25, §7.1, étape 7). La période retient les réservations dont la LIVRAISON
// tombe entre les deux dates (incluses). Le fichier contient des noms et des téléphones : réservé à la propriétaire, jamais mis en cache,
// et chaque export est inscrit au journal d'audit (période, format, nombre de lignes).

export interface ReservationsExportRequest {
  from: string;
  to: string;
  scope: ExportScope;
  format: ExportFormat;
}

export interface ExportFile {
  bytes: Uint8Array;
  filename: string;
  contentType: string;
  count: number;
}

const CONTENT_TYPES: Record<ExportFormat, string> = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };

const SELECT = {
  reference: true,
  status: true,
  pickupAt: true,
  returnAt: true,
  rentalTotal: true,
  discountAmount: true,
  deliveryFee: true,
  downPayment: true,
  depositTotal: true,
  settlementValidatedAt: true,
  customer: { select: { fullName: true, phone: true } },
  items: { orderBy: { id: 'asc' as const }, select: { nameSnapshot: true, sizeSnapshot: true } },
  payments: { select: { kind: true, amount: true, voidedAt: true } },
} as const;

export async function exportReservations(request: ReservationsExportRequest, admin: unknown, now: Date = new Date()): Promise<ExportFile> {
  assertOwner(admin);
  const window = exportWindow(request.from, request.to, EXPORT_MAX_DAYS);
  if (!window.ok) throw new HttpError(422, 'VALIDATION_ERROR', window.message, { fields: { [window.field]: [window.message] } });

  const rows = await prisma.reservation.findMany({
    where: { pickupAt: { gte: window.start, lt: window.endExclusive }, ...(request.scope === 'all' ? {} : { status: { not: 'EXPIRED' as const } }) },
    orderBy: [{ pickupAt: 'asc' }, { reference: 'asc' }],
    take: EXPORT_MAX_ROWS + 1,
    select: SELECT,
  });
  if (rows.length > EXPORT_MAX_ROWS) {
    const message = `Plus de ${new Intl.NumberFormat('fr-FR').format(EXPORT_MAX_ROWS)} réservations sur cette période : choisis une période plus courte.`;
    throw new HttpError(422, 'VALIDATION_ERROR', message, { fields: { to: [message] } });
  }

  const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { storeName: true } });
  const reservations: ExportReservationInput[] = rows.map((row) => ({
    reference: row.reference,
    status: row.status,
    customerName: row.customer.fullName,
    customerPhone: row.customer.phone,
    dresses: row.items.map((item) => ({ name: item.nameSnapshot, size: item.sizeSnapshot })),
    pickupAt: row.pickupAt,
    returnAt: row.returnAt,
    rentalTotal: row.rentalTotal,
    discountAmount: row.discountAmount,
    deliveryFee: row.deliveryFee,
    downPayment: row.downPayment,
    depositTotal: row.depositTotal,
    settlementValidated: row.settlementValidatedAt !== null,
    payments: row.payments,
  }));

  const table = buildReservationExport({
    reservations,
    title: settings?.storeName ?? 'Crochet Fantaisie',
    period: periodLabel(window.start, new Date(window.endExclusive.getTime() - 86_400_000)),
    scope: request.scope,
    generatedAt: now,
  });
  const bytes = request.format === 'xlsx' ? buildXlsx(table) : await renderReservationsPdf(table);

  await recordAudit(prisma, 'export.reservations', await resolveActor(prisma, admin), { from: request.from, to: request.to, scope: request.scope, format: request.format, count: rows.length });
  logInfo('export.reservations', { format: request.format, count: rows.length });
  return { bytes, filename: exportFilename(request.from, request.to, request.format), contentType: CONTENT_TYPES[request.format], count: rows.length };
}
