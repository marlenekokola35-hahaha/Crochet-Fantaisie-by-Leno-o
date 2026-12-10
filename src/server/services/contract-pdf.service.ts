import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { contractClauses } from '@/content/rental-terms';
import type { ContractData } from '@/lib/rental/desk/contract';
import { toPdfSafe, wrapText } from '@/lib/rental/desk/pdf-text';
import { formatFcfa } from '@/lib/money';
import { formatDay, formatHour } from '@/lib/rental/format';
import { ID_TYPE_LABELS, type IdTypeValue } from '@/lib/constants/reservation-admin';

// Contrat de location en PDF (CDC RM-38). Généré À LA DEMANDE depuis l'instantané figé à l'émission : rien n'est stocké en fichier, donc rien
// ne peut dériver de la base. Mise en page sobre A4, imprimable en noir et blanc : le contrat se signe sur papier, en main propre (D-14).
// Les polices standard n'encodent que WinAnsi : tout texte passe par `toPdfSafe` (les montants formatés en français contiennent des espaces
// insécables fines que Helvetica refuserait d'écrire).

const PAGE = { width: 595.28, height: 841.89 } as const; // A4 en points
const MARGIN = 48;
const CONTENT_WIDTH = PAGE.width - MARGIN * 2;
const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.38, 0.38, 0.38);
const RULE = rgb(0.75, 0.75, 0.75);

interface Cursor {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  regular: PDFFont;
  bold: PDFFont;
  pageNumber: number;
  reference: string;
}

const safeMoney = (amount: number): string => toPdfSafe(formatFcfa(amount));
const when = (iso: string): string => {
  const date = new Date(iso);
  return toPdfSafe(`${formatDay(date)} à ${formatHour(date)}`);
};

function footer(cursor: Cursor): void {
  cursor.page.drawText(toPdfSafe(`Contrat ${cursor.reference} — page ${cursor.pageNumber}`), { x: MARGIN, y: 26, size: 8, font: cursor.regular, color: MUTED });
}

function newPage(cursor: Cursor): void {
  footer(cursor);
  cursor.page = cursor.doc.addPage([PAGE.width, PAGE.height]);
  cursor.pageNumber += 1;
  cursor.y = PAGE.height - MARGIN;
}

function ensureSpace(cursor: Cursor, needed: number): void {
  if (cursor.y - needed < 56) newPage(cursor);
}

function text(cursor: Cursor, value: string, options: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number; gap?: number; width?: number } = {}): void {
  const size = options.size ?? 10;
  const font = options.bold ? cursor.bold : cursor.regular;
  const indent = options.indent ?? 0;
  const lines = wrapText(toPdfSafe(value), (options.width ?? CONTENT_WIDTH) - indent, (segment) => font.widthOfTextAtSize(segment, size));
  const lineHeight = size * 1.35;
  for (const line of lines) {
    ensureSpace(cursor, lineHeight);
    if (line) cursor.page.drawText(line, { x: MARGIN + indent, y: cursor.y - size, size, font, color: options.color ?? INK });
    cursor.y -= lineHeight;
  }
  cursor.y -= options.gap ?? 0;
}

function heading(cursor: Cursor, value: string): void {
  ensureSpace(cursor, 34);
  cursor.y -= 8;
  cursor.page.drawText(toPdfSafe(value.toUpperCase()), { x: MARGIN, y: cursor.y - 10, size: 10, font: cursor.bold, color: INK });
  cursor.y -= 16;
  cursor.page.drawLine({ start: { x: MARGIN, y: cursor.y }, end: { x: PAGE.width - MARGIN, y: cursor.y }, thickness: 0.6, color: RULE });
  cursor.y -= 8;
}

/** Ligne « libellé ……… valeur », la valeur alignée à droite. */
function row(cursor: Cursor, label: string, value: string, options: { bold?: boolean } = {}): void {
  ensureSpace(cursor, 15);
  const font = options.bold ? cursor.bold : cursor.regular;
  const safeValue = toPdfSafe(value);
  const valueWidth = font.widthOfTextAtSize(safeValue, 10);
  cursor.page.drawText(toPdfSafe(label), { x: MARGIN, y: cursor.y - 10, size: 10, font, color: INK });
  cursor.page.drawText(safeValue, { x: PAGE.width - MARGIN - valueWidth, y: cursor.y - 10, size: 10, font, color: INK });
  cursor.y -= 15;
}

export async function renderContractPdf(data: ContractData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(toPdfSafe(`Contrat de location ${data.reference}`));
  doc.setAuthor(toPdfSafe(data.lessor.storeName));
  doc.setCreationDate(new Date(data.issuedAt));
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const cursor: Cursor = { doc, page: doc.addPage([PAGE.width, PAGE.height]), y: PAGE.height - MARGIN, regular, bold, pageNumber: 1, reference: data.reference };

  text(cursor, data.lessor.storeName, { size: 11, bold: true });
  text(cursor, 'Contrat de location de robe', { size: 20, bold: true, gap: 2 });
  text(cursor, `Référence ${data.reference} — émis le ${when(data.issuedAt)}`, { size: 9, color: MUTED, gap: 6 });

  heading(cursor, 'Parties');
  text(cursor, `Loueur : ${data.lessor.legalName ?? data.lessor.storeName}${data.lessor.phone ? ` — téléphone ${data.lessor.phone}` : ''}`);
  text(cursor, `Locataire : ${data.customer.fullName} — téléphone ${data.customer.phone}`, { gap: 2 });

  heading(cursor, 'Livraison et retour');
  text(cursor, `Adresse de livraison : ${data.delivery.address}`);
  text(cursor, `Livraison : ${when(data.delivery.pickupAt)}`);
  text(cursor, `Retour : ${when(data.delivery.returnAt)} (${data.delivery.slots} période${data.delivery.slots > 1 ? 's' : ''} de 24 h)`, { gap: 2 });

  heading(cursor, data.lines.length > 1 ? 'Robes louées' : 'Robe louée');
  for (const line of data.lines) {
    ensureSpace(cursor, 44);
    text(cursor, `${line.name}${line.reference ? ` (${line.reference})` : ''}${line.size ? ` — taille ${line.size}` : ''}`, { bold: true });
    row(cursor, 'Location', safeMoney(line.rentalAmount));
    row(cursor, 'Caution', safeMoney(line.depositAmount));
    if (line.replacementValue !== null) row(cursor, 'Valeur de remplacement', safeMoney(line.replacementValue));
    cursor.y -= 4;
  }

  heading(cursor, 'Montants');
  const { amounts } = data;
  row(cursor, 'Location', safeMoney(amounts.rentalTotal));
  if (amounts.discountAmount > 0) row(cursor, `Remise${amounts.discountReason ? ` (${amounts.discountReason})` : ''}`, `- ${safeMoney(amounts.discountAmount)}`);
  row(cursor, 'Frais de livraison', amounts.deliveryFee === null ? 'à confirmer' : safeMoney(amounts.deliveryFee));
  row(cursor, 'Acompte à la réservation', safeMoney(amounts.downPayment));
  row(cursor, 'Solde avant la livraison', safeMoney(amounts.balance));
  row(cursor, `Caution${amounts.depositDueAt ? ` (au plus tard le ${toPdfSafe(formatDay(new Date(amounts.depositDueAt)))})` : ''}`, safeMoney(amounts.deposit), { bold: true });
  text(cursor, 'La caution n’est pas un paiement de la location : elle est rendue après le contrôle de la robe, sous réserve des retenues prévues ci-dessous.', { size: 8.5, color: MUTED, gap: 2 });

  heading(cursor, 'Conditions de location');
  contractClauses(data).forEach((clause, index) => text(cursor, `${index + 1}. ${clause}`, { gap: 3 }));
  if (data.idType) text(cursor, `Pièce d’identité vérifiée en main propre : ${ID_TYPE_LABELS[data.idType as IdTypeValue] ?? data.idType}.`, { size: 9, color: MUTED, gap: 2 });

  ensureSpace(cursor, 130);
  heading(cursor, 'Signatures');
  text(cursor, 'Fait à Bouaké, le ____ / ____ / ________', { gap: 14 });
  const columnTop = cursor.y;
  cursor.page.drawText('Le loueur', { x: MARGIN, y: columnTop - 10, size: 10, font: bold, color: INK });
  cursor.page.drawText('La locataire (« lu et approuvé »)', { x: PAGE.width / 2, y: columnTop - 10, size: 10, font: bold, color: INK });
  cursor.page.drawLine({ start: { x: MARGIN, y: columnTop - 70 }, end: { x: PAGE.width / 2 - 20, y: columnTop - 70 }, thickness: 0.6, color: RULE });
  cursor.page.drawLine({ start: { x: PAGE.width / 2, y: columnTop - 70 }, end: { x: PAGE.width - MARGIN, y: columnTop - 70 }, thickness: 0.6, color: RULE });
  cursor.y = columnTop - 80;

  footer(cursor);
  return doc.save();
}
