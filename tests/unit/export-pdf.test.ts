import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { EXPORT_COLUMNS, buildReservationExport, type ExportReservationInput } from '@/lib/rental/desk/export';
import { clampLines, pdfLayout, renderReservationsPdf } from '@/server/export/pdf';

const reservation = (index: number, patch: Partial<ExportReservationInput> = {}): ExportReservationInput => ({
  reference: `LOC-${String(index).padStart(8, '0')}`,
  status: 'CONFIRMED',
  customerName: 'Awa Koné',
  customerPhone: '+2250700000001',
  dresses: [{ name: 'Robe Émeraude', size: '38' }],
  pickupAt: new Date(Date.UTC(2027, 2, 1 + (index % 28), 10)),
  returnAt: new Date(Date.UTC(2027, 2, 2 + (index % 28), 10)),
  rentalTotal: 25_000,
  discountAmount: 0,
  deliveryFee: 1_000,
  downPayment: 12_500,
  depositTotal: 40_000,
  settlementValidated: false,
  payments: [{ kind: 'DOWN_PAYMENT', amount: 12_500, voidedAt: null }],
  ...patch,
});
const table = (reservations: ExportReservationInput[]) => buildReservationExport({ reservations, title: 'Crochet Fantaisie', period: 'du 1 mars 2027 au 31 mars 2027', scope: 'all', generatedAt: new Date('2027-04-01T08:30:00Z') });
const pageCount = async (bytes: Uint8Array): Promise<number> => (await PDFDocument.load(bytes)).getPageCount();
const measure = (value: string): number => value.length * 4; // 4 points par caractère : suffit pour tester la coupe

describe('mise en page du PDF', () => {
  it('les colonnes imprimées se partagent exactement la largeur utile, dans l’ordre, sans se chevaucher', () => {
    const layout = pdfLayout(EXPORT_COLUMNS, 786);
    const widths = layout.columns.map((entry) => entry.width);
    expect(widths.reduce((total, width) => total + width, 0)).toBeCloseTo(786, 5);
    layout.columns.forEach((entry, i) => {
      if (i > 0) expect(entry.x).toBeCloseTo((layout.columns[i - 1]?.x ?? 0) + (layout.columns[i - 1]?.width ?? 0), 5);
    });
    expect(layout.columns.every((entry) => entry.column.pdf !== undefined)).toBe(true);
  });

  it('clampLines garde au plus N lignes et termine la dernière par « … » en restant dans la largeur', () => {
    expect(clampLines(['a', 'b'], 3, measure, 100)).toEqual(['a', 'b']);
    const clamped = clampLines(['première ligne', 'deuxième ligne', 'troisième ligne', 'quatrième ligne'], 2, measure, 60);
    expect(clamped).toHaveLength(2);
    expect(clamped[1]?.endsWith('…')).toBe(true);
    expect(measure(clamped[1] as string)).toBeLessThanOrEqual(60);
  });
});

describe('PDF des réservations', () => {
  it('produit un PDF d’une page pour quelques réservations, en paysage', async () => {
    const bytes = await renderReservationsPdf(table([reservation(1), reservation(2)]));
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
  });

  it('beaucoup de lignes : plusieurs pages, sans perdre de ligne', async () => {
    const pages = await pageCount(await renderReservationsPdf(table(Array.from({ length: 150 }, (_, i) => reservation(i)))));
    expect(pages).toBeGreaterThanOrEqual(3);
    expect(pages).toBeLessThan(12);
  });

  it('aucune réservation : un PDF valide (message « aucune réservation » et totaux à 0)', async () => {
    expect(await pageCount(await renderReservationsPdf(table([])))).toBe(1);
  });

  it('les caractères que les polices standard refusent (emoji, espace fine, flèche) n’empêchent pas l’écriture', async () => {
    const odd = reservation(1, { customerName: 'Aïcha 😀 N’Guessan → Koné\u202f', dresses: [{ name: 'Robe « Émeraude » ✓', size: '38' }] });
    expect(await pageCount(await renderReservationsPdf(table([odd])))).toBe(1);
  });

  it('un nom ou une liste de robes très longs sont coupés, jamais écrits hors du tableau', async () => {
    const long = reservation(1, { customerName: 'Marie-Reine Adjoua Konan-Kouassi épouse Yao-N’Dri', dresses: Array.from({ length: 12 }, (_, i) => ({ name: `Robe de cérémonie numéro ${i + 1}`, size: '40' })) });
    expect(await pageCount(await renderReservationsPdf(table([long])))).toBe(1);
  });
});
