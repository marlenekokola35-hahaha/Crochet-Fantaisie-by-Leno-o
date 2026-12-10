import { describe, expect, it } from 'vitest';
import {
  EXPORT_COLUMNS,
  buildReservationExport,
  exportFilename,
  exportWindow,
  formatExportCell,
  monthPeriod,
  parseIsoDay,
  periodLabel,
  reservationFigures,
  reservationRow,
  type ExportReservationInput,
} from '@/lib/rental/desk/export';
import { revenueEvents, type DatedLedgerLine } from '@/lib/rental/desk/ledger';

const at = (day: string): Date => new Date(`${day}T10:00:00Z`);
const base = (patch: Partial<ExportReservationInput> = {}): ExportReservationInput => ({
  reference: 'LOC-AAAA0001',
  status: 'CLOSED',
  customerName: 'Awa Koné',
  customerPhone: '+2250700000001',
  dresses: [{ name: 'Robe Émeraude', size: '38' }],
  pickupAt: at('2027-03-10'),
  returnAt: at('2027-03-11'),
  rentalTotal: 25_000,
  discountAmount: 0,
  deliveryFee: 1_000,
  downPayment: 12_500,
  depositTotal: 40_000,
  settlementValidated: true,
  payments: [],
  ...patch,
});
const pay = (kind: ExportReservationInput['payments'][number]['kind'], amount: number, voidedAt: Date | null = null) => ({ kind, amount, voidedAt });

/** Chiffre d'affaires selon le rejeu des lignes de l'écran « Aujourd'hui » : le même nombre doit sortir de l'export. */
const replayRevenue = (reservation: ExportReservationInput): number => {
  const lines: DatedLedgerLine[] = reservation.payments.map((payment, index) => ({ kind: payment.kind, amount: payment.amount, voided: payment.voidedAt !== null, receivedAt: new Date(Date.UTC(2027, 2, 1, index)) }));
  return revenueEvents(lines).reduce((total, event) => total + event.amount, 0);
};

describe('chiffres d’une réservation exportée', () => {
  it('location payée en entier, caution rendue : la caution n’est jamais du chiffre d’affaires', () => {
    const reservation = base({ payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('DEPOSIT_REFUNDED', 40_000)] });
    expect(reservationFigures(reservation)).toMatchObject({ rentalReceivedNet: 26_000, depositReceived: 40_000, depositRefunded: 40_000, revenue: 26_000, depositHeld: 0, outstanding: 0 });
  });

  it('une pénalité retenue sur la caution entre dans l’encaissé ; le reste de la caution reste à rendre', () => {
    const reservation = base({ status: 'RETURNED', payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('LATE_PENALTY', 4_000)] });
    const figures = reservationFigures(reservation);
    expect(figures).toMatchObject({ chargesFromDeposit: 4_000, revenue: 30_000, depositHeld: 36_000 });
  });

  it('une charge plus grande que la caution : seule la part retenue puis le complément payé comptent', () => {
    const owed = base({ status: 'RETURNED', payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('LOSS_COMPENSATION', 60_000)] });
    expect(reservationFigures(owed)).toMatchObject({ chargesFromDeposit: 40_000, revenue: 66_000, outstanding: 20_000, depositHeld: 0 });
    const paid = base({ status: 'RETURNED', payments: [...owed.payments, pay('EXTRA_CHARGE_PAID', 20_000)] });
    expect(reservationFigures(paid)).toMatchObject({ extraPaid: 20_000, revenue: 86_000, outstanding: 0 });
  });

  it('un remboursement de location retranche ; une ligne annulée est ignorée', () => {
    const reservation = base({ status: 'CANCELLED', payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 99_999, at('2027-03-02')), pay('REFUND', 9_375)] });
    expect(reservationFigures(reservation)).toMatchObject({ rentalReceivedNet: 3_125, revenue: 3_125, outstanding: 0 });
  });

  it('même chiffre d’affaires que le rejeu des lignes (une seule définition, RM-25)', () => {
    const scenarios: ExportReservationInput[] = [
      base({ payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('DEPOSIT_REFUNDED', 40_000)] }),
      base({ status: 'RETURNED', payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('LATE_PENALTY', 4_000), pay('CLEANING_WITHHELD', 2_000)] }),
      base({ status: 'RETURNED', payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000), pay('LOSS_COMPENSATION', 60_000), pay('EXTRA_CHARGE_PAID', 5_000)] }),
      base({ status: 'CANCELLED', payments: [pay('DOWN_PAYMENT', 12_500), pay('DEPOSIT_RECEIVED', 40_000), pay('REFUND', 9_375), pay('DEPOSIT_REFUNDED', 40_000)] }),
      base({ payments: [pay('DOWN_PAYMENT', 12_500), pay('DEPOSIT_RECEIVED', 40_000, at('2027-03-03')), pay('BALANCE', 13_500)] }),
    ];
    for (const scenario of scenarios) expect(reservationFigures(scenario).revenue).toBe(replayRevenue(scenario));
  });

  it('une demande expirée ou annulée ne doit plus rien : reste à recevoir 0 ; une demande vivante doit encore sa location', () => {
    expect(reservationFigures(base({ status: 'EXPIRED', payments: [] })).outstanding).toBe(0);
    expect(reservationFigures(base({ status: 'CANCELLED', payments: [] })).outstanding).toBe(0);
    expect(reservationFigures(base({ status: 'REQUESTED', payments: [] })).outstanding).toBe(26_000);
    expect(reservationFigures(base({ status: 'CONFIRMED', payments: [pay('DOWN_PAYMENT', 12_500)] })).outstanding).toBe(13_500);
  });
});

describe('ligne et tableau exportés', () => {
  it('une cellule par colonne, dans l’ordre ; frais de livraison « à confirmer » plutôt que 0 (RM-03)', () => {
    const row = reservationRow(base({ deliveryFee: null, dresses: [{ name: 'Robe A', size: '38' }, { name: 'Robe B', size: null }] }));
    expect(row).toHaveLength(EXPORT_COLUMNS.length);
    expect(row[0]).toBe('LOC-AAAA0001');
    expect(row[1]).toBe('Clôturée');
    expect(row[4]).toBe('Robe A (38) ; Robe B');
    expect(row[EXPORT_COLUMNS.findIndex((column) => column.header === 'Frais de livraison')]).toBe('à confirmer');
  });

  it('les colonnes imprimées dans le PDF sont un sous-ensemble ; le détail complet est dans Excel', () => {
    const printed = EXPORT_COLUMNS.filter((column) => column.pdf !== undefined);
    expect(printed.length).toBeGreaterThan(5);
    expect(printed.length).toBeLessThan(EXPORT_COLUMNS.length);
    expect(EXPORT_COLUMNS.find((column) => column.header === 'Téléphone')?.pdf).toBeUndefined();
  });

  it('trie par date de livraison puis référence, et additionne les totaux (cautions à part)', () => {
    const late = base({ reference: 'LOC-B', pickupAt: at('2027-03-20'), payments: [pay('DOWN_PAYMENT', 12_500), pay('BALANCE', 13_500), pay('DEPOSIT_RECEIVED', 40_000)] });
    const early = base({ reference: 'LOC-A', pickupAt: at('2027-03-05'), status: 'CONFIRMED', payments: [pay('DOWN_PAYMENT', 12_500)] });
    const table = buildReservationExport({ reservations: [late, early], title: 'Crochet Fantaisie', period: 'du 1 mars 2027 au 31 mars 2027', scope: 'active', generatedAt: at('2027-04-01') });
    expect(table.rows.map((row) => row[0])).toEqual(['LOC-A', 'LOC-B']);
    expect(table.totals).toEqual({ count: 2, revenue: 12_500 + 26_000, depositsReceived: 40_000, depositsRefunded: 0, depositsHeld: 40_000, outstanding: 13_500 });
    expect(table.scope).toBe('Sans les demandes expirées');
  });

  it('aucune réservation : un tableau vide, des totaux à 0', () => {
    const table = buildReservationExport({ reservations: [], title: 'x', period: 'p', scope: 'all', generatedAt: at('2027-04-01') });
    expect(table.rows).toEqual([]);
    expect(table.totals).toEqual({ count: 0, revenue: 0, depositsReceived: 0, depositsRefunded: 0, depositsHeld: 0, outstanding: 0 });
  });
});

describe('période de l’export', () => {
  it('parseIsoDay n’accepte que de vrais jours de calendrier', () => {
    expect(parseIsoDay('2027-03-15')?.toISOString()).toBe('2027-03-15T00:00:00.000Z');
    expect(parseIsoDay('2028-02-29')).not.toBeNull();
    expect(parseIsoDay('2027-02-29')).toBeNull();
    expect(parseIsoDay('2027-13-01')).toBeNull();
    expect(parseIsoDay('15/03/2027')).toBeNull();
    expect(parseIsoDay('2027-3-5')).toBeNull();
    expect(parseIsoDay('')).toBeNull();
  });

  it('exportWindow : dernier jour inclus, ordre, durée maximale', () => {
    const ok = exportWindow('2027-03-01', '2027-03-31', 366);
    expect(ok).toMatchObject({ ok: true, days: 31 });
    if (ok.ok) {
      expect(ok.start.toISOString()).toBe('2027-03-01T00:00:00.000Z');
      expect(ok.endExclusive.toISOString()).toBe('2027-04-01T00:00:00.000Z');
    }
    expect(exportWindow('2027-03-10', '2027-03-10', 366)).toMatchObject({ ok: true, days: 1 });
    expect(exportWindow('2027-03-10', '2027-03-09', 366)).toMatchObject({ ok: false, field: 'to' });
    expect(exportWindow('2027-02-30', '2027-03-09', 366)).toMatchObject({ ok: false, field: 'from' });
    expect(exportWindow('2027-03-01', 'demain', 366)).toMatchObject({ ok: false, field: 'to' });
    expect(exportWindow('2027-01-01', '2027-12-31', 366)).toMatchObject({ ok: true, days: 365 });
    expect(exportWindow('2027-01-01', '2028-01-01', 366)).toMatchObject({ ok: true, days: 366 }); // une année entière plus un jour : à la limite
    expect(exportWindow('2027-01-01', '2028-01-02', 366)).toMatchObject({ ok: false, field: 'to' });
  });

  it('monthPeriod : ce mois, le mois dernier (y compris au passage d’année), février bissextile', () => {
    expect(monthPeriod(at('2027-03-15'), 0)).toEqual({ from: '2027-03-01', to: '2027-03-31' });
    expect(monthPeriod(at('2027-03-15'), -1)).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(monthPeriod(at('2027-01-05'), -1)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthPeriod(at('2028-03-05'), -1)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('libellé de période et nom de fichier', () => {
    const label = periodLabel(new Date('2027-03-01T00:00:00Z'), new Date('2027-03-31T00:00:00Z'));
    expect(label).toContain('mars 2027');
    expect(label.startsWith('du ')).toBe(true);
    expect(exportFilename('2027-03-01', '2027-03-31', 'xlsx')).toBe('reservations-2027-03-01_2027-03-31.xlsx');
    expect(exportFilename('2027-03-01', '2027-03-31', 'pdf')).toBe('reservations-2027-03-01_2027-03-31.pdf');
  });

  it('formatExportCell : nombres groupés, dates à l’heure de Bouaké, vide pour null', () => {
    expect(formatExportCell(null)).toBe('');
    expect(formatExportCell('à confirmer')).toBe('à confirmer');
    expect(formatExportCell(1_250_000).replace(/[\s\u00a0\u202f]/g, ' ')).toBe('1 250 000');
    expect(formatExportCell(new Date('2027-03-15T10:05:00Z'))).toBe('15/03/2027 10:05');
  });
});
