import { RESERVATION_STATUS_LABELS, type RentalPaymentKindValue, type ReservationStatusValue } from './labels';
import { summarizeLedger, type LedgerLine } from './ledger';

// Export des réservations sur une période, en Excel et en PDF (CDC D-25, §7.1, §19.6, étape 7). Fonctions PURES : le service charge les lignes,
// ce module calcule les chiffres et construit un tableau neutre (`ExportTable`) que les deux rendus (xlsx, pdf) se contentent de mettre en page.
//
// CHIFFRES : tout vient de `summarizeLedger` (une seule source, RM-22). « Encaissé hors caution » (RM-25, RM-60) = location reçue − remboursements
// + part des charges retenue sur la caution + compléments payés. La caution n'en fait jamais partie. C'est la somme de TOUT ce qui a été reçu pour
// ces réservations, quelle que soit la date de réception : ce n'est pas le « chiffre d'affaires du mois » de l'écran « Aujourd'hui », qui compte l'argent
// reçu PENDANT le mois (les deux montants coïncident seulement si chaque réservation est payée dans le mois de sa livraison).

export type ExportScope = 'active' | 'all';
export const EXPORT_SCOPES = ['active', 'all'] as const satisfies readonly ExportScope[];
export const EXPORT_SCOPE_LABELS: Record<ExportScope, string> = { active: 'Sans les demandes expirées', all: 'Toutes les réservations' };

export type ExportFormat = 'xlsx' | 'pdf';
export const EXPORT_FORMATS = ['xlsx', 'pdf'] as const satisfies readonly ExportFormat[];

export type ExportCell = string | number | Date | null;
export type ExportColumnKind = 'text' | 'money' | 'datetime';

export interface ExportColumn {
  header: string;
  kind: ExportColumnKind;
  /** Largeur de la colonne Excel, en caractères. */
  width: number;
  /** Poids de la colonne dans le PDF ; absent = colonne seulement dans Excel (le PDF paysage ne peut pas tout porter). */
  pdf?: number;
}

export const EXPORT_COLUMNS: readonly ExportColumn[] = [
  { header: 'Référence', kind: 'text', width: 14, pdf: 11 },
  { header: 'Statut', kind: 'text', width: 13, pdf: 9 },
  { header: 'Cliente', kind: 'text', width: 24, pdf: 15 },
  { header: 'Téléphone', kind: 'text', width: 16 },
  { header: 'Robes', kind: 'text', width: 34, pdf: 19 },
  { header: 'Livraison', kind: 'datetime', width: 17, pdf: 11 },
  { header: 'Retour prévu', kind: 'datetime', width: 17, pdf: 11 },
  { header: 'Location', kind: 'money', width: 12, pdf: 8 },
  { header: 'Remise', kind: 'money', width: 10 },
  { header: 'Frais de livraison', kind: 'money', width: 13 },
  { header: 'Location reçue (nette)', kind: 'money', width: 14, pdf: 8 },
  { header: 'Caution reçue', kind: 'money', width: 13, pdf: 8 },
  { header: 'Caution rendue', kind: 'money', width: 13, pdf: 8 },
  { header: 'Retenu sur la caution', kind: 'money', width: 14 },
  { header: 'Complément payé', kind: 'money', width: 13 },
  { header: 'Encaissé hors caution', kind: 'money', width: 15, pdf: 9 },
  { header: 'Reste à recevoir', kind: 'money', width: 14, pdf: 8 },
];

export interface ExportTotals {
  count: number;
  /** Encaissé hors caution (RM-25). */
  revenue: number;
  depositsReceived: number;
  depositsRefunded: number;
  /** Cautions encore détenues : reçues − retenues − rendues. Elles se rendent : ce n'est pas du chiffre d'affaires. */
  depositsHeld: number;
  outstanding: number;
}

export interface ExportTable {
  title: string;
  /** « du 1 mars 2027 au 31 mars 2027 » */
  period: string;
  scope: string;
  generatedAt: Date;
  columns: readonly ExportColumn[];
  rows: ExportCell[][];
  totals: ExportTotals;
}

export interface ExportReservationInput {
  reference: string;
  status: ReservationStatusValue;
  customerName: string;
  customerPhone: string;
  dresses: ReadonlyArray<{ name: string; size: string | null }>;
  pickupAt: Date;
  returnAt: Date;
  rentalTotal: number;
  discountAmount: number;
  /** null = « à confirmer » (RM-03) : jamais compté comme 0. */
  deliveryFee: number | null;
  downPayment: number;
  depositTotal: number;
  settlementValidated: boolean;
  payments: ReadonlyArray<{ kind: RentalPaymentKindValue; amount: number; voidedAt: Date | null }>;
}

export interface ReservationFigures {
  rentalReceivedNet: number;
  depositReceived: number;
  depositRefunded: number;
  chargesFromDeposit: number;
  extraPaid: number;
  revenue: number;
  depositHeld: number;
  outstanding: number;
}

/** Une réservation expirée ou annulée n'est plus due : son « reste à recevoir » est 0, même si la location n'a jamais été payée en entier. */
const NOT_DUE_STATUSES: readonly ReservationStatusValue[] = ['EXPIRED', 'CANCELLED'];

export function reservationFigures(input: ExportReservationInput): ReservationFigures {
  const lines: LedgerLine[] = input.payments.map((payment) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null }));
  const summary = summarizeLedger(
    { status: input.status, rentalTotal: input.rentalTotal, discountAmount: input.discountAmount, deliveryFee: input.deliveryFee, downPayment: input.downPayment, depositTotal: input.depositTotal, settlementValidated: input.settlementValidated },
    lines,
  );
  const rentalReceivedNet = summary.rentalReceived - summary.rentalRefunded;
  return {
    rentalReceivedNet,
    depositReceived: summary.depositReceived,
    depositRefunded: summary.depositRefunded,
    chargesFromDeposit: summary.chargesFromDeposit,
    extraPaid: summary.extraPaid,
    revenue: rentalReceivedNet + summary.chargesFromDeposit + summary.extraPaid,
    depositHeld: summary.depositRefundable,
    outstanding: NOT_DUE_STATUSES.includes(input.status) ? 0 : summary.rentalOutstanding + summary.owedByCustomer,
  };
}

const dressLabel = (dress: { name: string; size: string | null }): string => (dress.size ? `${dress.name} (${dress.size})` : dress.name);

export function reservationRow(input: ExportReservationInput): ExportCell[] {
  const figures = reservationFigures(input);
  return [
    input.reference,
    RESERVATION_STATUS_LABELS[input.status],
    input.customerName,
    input.customerPhone,
    input.dresses.map(dressLabel).join(' ; '),
    input.pickupAt,
    input.returnAt,
    input.rentalTotal,
    input.discountAmount,
    input.deliveryFee === null ? 'à confirmer' : input.deliveryFee,
    figures.rentalReceivedNet,
    figures.depositReceived,
    figures.depositRefunded,
    figures.chargesFromDeposit,
    figures.extraPaid,
    figures.revenue,
    figures.outstanding,
  ];
}

export function buildReservationExport(input: { reservations: readonly ExportReservationInput[]; title: string; period: string; scope: ExportScope; generatedAt: Date }): ExportTable {
  const ordered = [...input.reservations].sort((a, b) => a.pickupAt.getTime() - b.pickupAt.getTime() || a.reference.localeCompare(b.reference));
  const totals: ExportTotals = { count: ordered.length, revenue: 0, depositsReceived: 0, depositsRefunded: 0, depositsHeld: 0, outstanding: 0 };
  for (const reservation of ordered) {
    const figures = reservationFigures(reservation);
    totals.revenue += figures.revenue;
    totals.depositsReceived += figures.depositReceived;
    totals.depositsRefunded += figures.depositRefunded;
    totals.depositsHeld += figures.depositHeld;
    totals.outstanding += figures.outstanding;
  }
  return { title: input.title, period: input.period, scope: EXPORT_SCOPE_LABELS[input.scope], generatedAt: input.generatedAt, columns: EXPORT_COLUMNS, rows: ordered.map(reservationRow), totals };
}

// ---------------------------------------------------------------------------
// Période
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/** « AAAA-MM-JJ » strict, jour de calendrier réel (le 30 février est refusé) → minuit UTC (Bouaké = UTC+0, CDC §9.4) ; null sinon. */
export function parseIsoDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

export type ExportWindow = { ok: true; start: Date; endExclusive: Date; days: number } | { ok: false; field: 'from' | 'to'; message: string };

/** Du premier au dernier jour INCLUS. Refuse une date invalide, une période à l'envers ou plus longue que `maxDays`. */
export function exportWindow(from: string, to: string, maxDays: number): ExportWindow {
  const start = parseIsoDay(from);
  const end = parseIsoDay(to);
  if (!start) return { ok: false, field: 'from', message: 'Date de début invalide.' };
  if (!end) return { ok: false, field: 'to', message: 'Date de fin invalide.' };
  if (end.getTime() < start.getTime()) return { ok: false, field: 'to', message: 'La date de fin doit être après la date de début.' };
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (days > maxDays) return { ok: false, field: 'to', message: `La période est trop longue : ${maxDays} jours au maximum.` };
  return { ok: true, start, endExclusive: new Date(end.getTime() + DAY_MS), days };
}

const LONG_DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function periodLabel(from: Date, to: Date): string {
  return `du ${LONG_DAY.format(from)} au ${LONG_DAY.format(to)}`;
}

/** Premier et dernier jour d'un mois (AAAA-MM-JJ), `monthOffset` mois avant (-1) ou après (+1) celui de `now` : sert aux raccourcis du formulaire. */
export function monthPeriod(now: Date, monthOffset: number): { from: string; to: string } {
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

export const exportFilename = (from: string, to: string, format: ExportFormat): string => `reservations-${from}_${to}.${format}`;

// ---------------------------------------------------------------------------
// Mise en forme des cellules (PDF)
// ---------------------------------------------------------------------------

const INT = new Intl.NumberFormat('fr-FR');
// Les dates passent par le fuseau Africa/Abidjan (CDC §9.4) : identique à UTC aujourd'hui, mais juste si l'hébergement change.
const DATE_TIME = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Abidjan' });

export const formatExportInt = (value: number): string => INT.format(value);
export const formatExportDateTime = (value: Date): string => DATE_TIME.format(value).replace(',', '');

export function formatExportCell(cell: ExportCell): string {
  if (cell === null) return '';
  if (cell instanceof Date) return formatExportDateTime(cell);
  if (typeof cell === 'number') return formatExportInt(cell);
  return cell;
}
