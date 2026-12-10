import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { formatExportCell, formatExportInt, type ExportColumn, type ExportTable } from '@/lib/rental/desk/export';
import { toPdfSafe, wrapText } from '@/lib/rental/desk/pdf-text';

// Export PDF des réservations (CDC D-25) : A4 paysage, en-tête de tableau répété à chaque page, totaux et rappel de la règle de la caution à la fin.
// Seules les colonnes qui portent un poids `pdf` sont imprimées (le détail complet est dans l'Excel). Même police et même nettoyage de texte que
// le contrat (`toPdfSafe`) : les polices standard n'encodent que WinAnsi, un caractère hors de ce jeu ferait échouer l'écriture.

const PAGE = { width: 841.89, height: 595.28 } as const; // A4 paysage, en points
const MARGIN = 28;
const FOOTER_Y = 18;
const BOTTOM = 40;
const BODY_SIZE = 7.5;
const HEAD_SIZE = 7;
const LINE = BODY_SIZE * 1.3;
const MAX_CELL_LINES = 3;
const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.38, 0.38, 0.38);
const RULE = rgb(0.8, 0.8, 0.8);
const BAND = rgb(0.965, 0.955, 0.93);
const GREEN = rgb(0.047, 0.125, 0.078); // vert du logo #0C2014
const WHITE = rgb(1, 1, 1);

interface Layout {
  columns: Array<{ column: ExportColumn; x: number; width: number; index: number }>;
}

/** Colonnes imprimées et leurs abscisses : la largeur utile se répartit selon les poids. */
export function pdfLayout(columns: readonly ExportColumn[], usable: number): Layout {
  const printed = columns.map((column, index) => ({ column, index })).filter((entry) => entry.column.pdf !== undefined);
  const weight = printed.reduce((total, entry) => total + (entry.column.pdf as number), 0);
  let x = MARGIN;
  return {
    columns: printed.map((entry) => {
      const width = (usable * (entry.column.pdf as number)) / weight;
      const placed = { ...entry, x, width };
      x += width;
      return placed;
    }),
  };
}

/** Garde au plus `max` lignes ; si le texte est plus long, la dernière ligne finit par « … ». */
export function clampLines(lines: string[], max: number, measure: (value: string) => number, width: number): string[] {
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = (kept[max - 1] as string).replace(/\s+$/, '');
  while (last.length > 1 && measure(`${last}…`) > width) last = last.slice(0, -1);
  kept[max - 1] = `${last}…`;
  return kept;
}

export async function renderReservationsPdf(table: ExportTable): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(toPdfSafe(`${table.title} — ${table.period}`));
  doc.setCreationDate(table.generatedAt);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const usable = PAGE.width - MARGIN * 2;
  const layout = pdfLayout(table.columns, usable);

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;

  const draw = (value: string, x: number, top: number, size: number, font: PDFFont, color = INK): void => {
    page.drawText(toPdfSafe(value), { x, y: top - size, size, font, color });
  };

  // En-tête du document (première page seulement).
  draw(table.title, MARGIN, y, 14, bold);
  y -= 20;
  draw(`Réservations — ${table.period}`, MARGIN, y, 9.5, regular, MUTED);
  y -= 13;
  draw(`${table.scope} · montants en FCFA · réservations livrées pendant la période`, MARGIN, y, 8, regular, MUTED);
  y -= 18;

  const headerLines = (column: ExportColumn, width: number): string[] => wrapText(toPdfSafe(column.header), width - 6, (segment) => bold.widthOfTextAtSize(segment, HEAD_SIZE));

  const drawHeader = (): void => {
    const lines = layout.columns.map((entry) => headerLines(entry.column, entry.width));
    const height = Math.max(...lines.map((entry) => entry.length)) * (HEAD_SIZE * 1.25) + 8;
    page.drawRectangle({ x: MARGIN, y: y - height, width: usable, height, color: GREEN });
    layout.columns.forEach((entry, i) => {
      (lines[i] as string[]).forEach((line, j) => {
        const lineWidth = bold.widthOfTextAtSize(line, HEAD_SIZE);
        const x = entry.column.kind === 'money' ? entry.x + entry.width - 3 - lineWidth : entry.x + 3;
        page.drawText(line, { x, y: y - 4 - HEAD_SIZE - j * (HEAD_SIZE * 1.25), size: HEAD_SIZE, font: bold, color: WHITE });
      });
    });
    y -= height;
  };

  const newPage = (): void => {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
    drawHeader();
  };

  drawHeader();

  if (table.rows.length === 0) {
    y -= 8;
    draw('Aucune réservation sur cette période.', MARGIN + 3, y, 9, regular, MUTED);
    y -= 20;
  }

  table.rows.forEach((row, rowIndex) => {
    const cells = layout.columns.map((entry) => {
      const text = toPdfSafe(formatExportCell(row[entry.index] ?? null));
      const measure = (segment: string): number => regular.widthOfTextAtSize(segment, BODY_SIZE);
      return entry.column.kind === 'text' ? clampLines(wrapText(text, entry.width - 6, measure), MAX_CELL_LINES, measure, entry.width - 6) : [text];
    });
    const height = Math.max(...cells.map((lines) => lines.length)) * LINE + 5;
    if (y - height < BOTTOM) newPage();
    if (rowIndex % 2 === 1) page.drawRectangle({ x: MARGIN, y: y - height, width: usable, height, color: BAND });
    layout.columns.forEach((entry, i) => {
      (cells[i] as string[]).forEach((line, j) => {
        const lineWidth = regular.widthOfTextAtSize(line, BODY_SIZE);
        const x = entry.column.kind === 'money' ? entry.x + entry.width - 3 - lineWidth : entry.x + 3;
        page.drawText(line, { x, y: y - 3 - BODY_SIZE - j * LINE, size: BODY_SIZE, font: regular, color: INK });
      });
    });
    y -= height;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.4, color: RULE });
  });

  // Totaux : un bloc qui ne se coupe pas entre deux pages.
  const { totals } = table;
  const summary: Array<[string, string, boolean]> = [
    ['Réservations', formatExportInt(totals.count), false],
    ['Encaissé hors caution', `${formatExportInt(totals.revenue)} FCFA`, true],
    ['Cautions reçues', `${formatExportInt(totals.depositsReceived)} FCFA`, false],
    ['Cautions rendues', `${formatExportInt(totals.depositsRefunded)} FCFA`, false],
    ['Cautions encore détenues (à rendre)', `${formatExportInt(totals.depositsHeld)} FCFA`, false],
    ['Reste à recevoir', `${formatExportInt(totals.outstanding)} FCFA`, false],
  ];
  const note = 'La caution n’est pas du chiffre d’affaires : elle se rend après le contrôle de la robe. Seule la part retenue sur la caution (pénalité, entretien, réparation, perte) est comptée dans « Encaissé hors caution », qui additionne tout ce qui a été reçu pour ces réservations, moins les remboursements.';
  const noteLines = wrapText(toPdfSafe(note), 420, (segment) => regular.widthOfTextAtSize(segment, 7.5));
  const blockHeight = 18 + summary.length * 14 + noteLines.length * 10 + 8;
  if (y - blockHeight < BOTTOM) newPage();
  y -= 14;
  summary.forEach(([label, value, strong]) => {
    const font = strong ? bold : regular;
    draw(label, MARGIN, y, 9, font);
    draw(value, MARGIN + 230, y, 9, font);
    y -= 14;
  });
  y -= 4;
  noteLines.forEach((line) => {
    draw(line, MARGIN, y, 7.5, regular, MUTED);
    y -= 10;
  });

  // Pied de page avec « page i / n » (le total n'est connu qu'à la fin).
  const pages = doc.getPages();
  pages.forEach((current, i) => {
    current.drawText(toPdfSafe(`${table.title} — réservations ${table.period} — page ${i + 1} / ${pages.length}`), { x: MARGIN, y: FOOTER_Y, size: 7, font: regular, color: MUTED });
  });
  return doc.save();
}
