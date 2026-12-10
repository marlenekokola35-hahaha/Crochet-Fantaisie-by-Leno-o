import { deflateRawSync } from 'node:zlib';
import type { ExportCell, ExportColumn, ExportTable } from '@/lib/rental/desk/export';

// Classeur Excel (.xlsx) des réservations, SANS dépendance : un .xlsx est une archive ZIP de fichiers XML, et Node fournit déjà la compression
// (`node:zlib`). Deux feuilles : « Réservations » (une ligne par réservation, en-tête figé, filtres) et « Résumé » (période, totaux, explications).
// Les textes sont écrits en chaînes littérales (`inlineStr`) : un nom de cliente qui commencerait par « = » ne devient jamais une formule.
// Pourquoi pas `write-excel-file` (CDC §8.1) : le code d'export de Meëra n'était pas dans les fichiers reçus et la version installée est inconnue ;
// ce module ne dépend que du tableau neutre `ExportTable`, on peut donc le remplacer par un autre rendu sans toucher au reste.

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** Retire les caractères interdits en XML 1.0 puis échappe les cinq caractères spéciaux. */
export function escapeXml(value: string): string {
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let letters = '';
  let n = index;
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letters;
}

/** Date → numéro de série Excel (jours depuis le 30/12/1899). L'heure stockée est l'heure UTC, identique à celle de Bouaké (UTC+0). */
export const excelSerial = (date: Date): number => Math.round(date.getTime() / 1000) / 86_400 + 25_569; // à la seconde près : pas de dérive d'arrondi visible dans Excel

// Styles (indices dans cellXfs de styles.xml ci-dessous).
const STYLE = { text: 0, header: 1, money: 2, datetime: 3, title: 4, bold: 5, boldMoney: 6, note: 7 } as const;

const STYLES_XML = `${XML_HEADER}
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts>
<fonts count="5">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><i/><sz val="10"/><color rgb="FF5B6661"/><name val="Calibri"/></font>
</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C2014"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="3" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function cellXml(ref: string, cell: ExportCell, textStyle: number, numberStyle: number): string {
  if (cell === null) return '';
  if (cell instanceof Date) return `<c r="${ref}" s="${STYLE.datetime}"><v>${excelSerial(cell)}</v></c>`;
  if (typeof cell === 'number') return Number.isFinite(cell) ? `<c r="${ref}" s="${numberStyle}"><v>${cell}</v></c>` : '';
  return `<c r="${ref}" s="${textStyle}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`;
}

const rowXml = (index: number, cells: string, height?: number): string => `<row r="${index}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells}</row>`;
const colsXml = (widths: readonly number[]): string => `<cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>`;

function reservationsSheet(table: ExportTable): string {
  const columns = table.columns;
  const header = columns.map((column, i) => `<c r="${columnLetter(i)}1" s="${STYLE.header}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(column.header)}</t></is></c>`).join('');
  const rows = table.rows.map((row, r) =>
    rowXml(
      r + 2,
      row.map((cell, i) => cellXml(`${columnLetter(i)}${r + 2}`, cell, STYLE.text, (columns[i] as ExportColumn).kind === 'money' ? STYLE.money : STYLE.text)).join(''),
    ),
  );
  const last = `${columnLetter(columns.length - 1)}${Math.max(1, table.rows.length + 1)}`;
  return `${XML_HEADER}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${colsXml(columns.map((column) => column.width))}
<sheetData>${rowXml(1, header, 32)}${rows.join('')}</sheetData>
<autoFilter ref="A1:${last}"/>
</worksheet>`;
}

function summarySheet(table: ExportTable): string {
  const { totals } = table;
  const lines: string[] = [];
  let r = 0;
  const text = (value: string, style: number = STYLE.text): string => {
    r += 1;
    lines.push(rowXml(r, `<c r="A${r}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`));
    return `A${r}`;
  };
  const pair = (label: string, value: number, bold = false): void => {
    r += 1;
    lines.push(rowXml(r, `<c r="A${r}" s="${bold ? STYLE.bold : STYLE.text}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(label)}</t></is></c><c r="B${r}" s="${bold ? STYLE.boldMoney : STYLE.money}"><v>${value}</v></c>`));
  };
  const note = (value: string): void => {
    r += 1;
    // Les notes occupent deux colonnes fusionnées (hauteur fixe : Excel n'ajuste pas la hauteur des cellules fusionnées).
    lines.push(rowXml(r, `<c r="A${r}" s="${STYLE.note}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`, 48));
    merges.push(`A${r}:B${r}`);
  };
  const merges: string[] = [];

  text(table.title, STYLE.title);
  text(`Période : ${table.period}`);
  text(`Réservations : ${table.scope}`);
  text(`Généré le ${table.generatedAt.toISOString().slice(0, 16).replace('T', ' à ')} (heure de Bouaké)`);
  r += 1;
  pair('Nombre de réservations', totals.count);
  pair('Encaissé hors caution (FCFA)', totals.revenue, true);
  pair('Cautions reçues (FCFA)', totals.depositsReceived);
  pair('Cautions rendues (FCFA)', totals.depositsRefunded);
  pair('Cautions encore détenues (FCFA)', totals.depositsHeld);
  pair('Reste à recevoir (FCFA)', totals.outstanding);
  r += 1;
  note('La caution n’est pas du chiffre d’affaires : elle se rend après le contrôle de la robe. Seule la part retenue sur la caution (pénalité de retard, entretien, réparation, perte) est comptée dans « Encaissé hors caution ».');
  note('« Encaissé hors caution » additionne tout ce qui a été reçu pour ces réservations (acomptes, soldes, compléments, retenues), moins les remboursements, quelle que soit la date de réception. Il ne correspond donc pas au chiffre d’affaires du mois de l’écran « Aujourd’hui », qui compte l’argent reçu pendant le mois.');
  note('La période retient les réservations dont la livraison tombe entre les deux dates (incluses).');

  return `${XML_HEADER}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetFormatPr defaultRowHeight="15"/>
${colsXml([52, 22])}
<sheetData>${lines.join('')}</sheetData>
<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>
</worksheet>`;
}

// ---------------------------------------------------------------------------
// Archive ZIP (méthode « deflate », CRC-32 maison : `zlib.crc32` n'existe pas sur toutes les versions de Node)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = (CRC_TABLE[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Buffer;
}

export function zipEntries(entries: readonly ZipEntry[], when: Date): Buffer {
  const dosTime = (when.getUTCHours() << 11) | (when.getUTCMinutes() << 5) | (when.getUTCSeconds() >> 1);
  const dosDate = (Math.max(0, when.getUTCFullYear() - 1980) << 9) | ((when.getUTCMonth() + 1) << 5) | when.getUTCDate();
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const packed = deflateRawSync(entry.data);
    const crc = crc32(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // noms en UTF-8
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, packed);
    centrals.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const centralSize = centrals.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

const SHEET_NAMES = ['Réservations', 'Résumé'] as const;

/** Classeur complet. Les noms de feuilles respectent les limites d'Excel (31 caractères, sans `[]:*?/\`). */
export function buildXlsx(table: ExportTable): Uint8Array {
  const files: ZipEntry[] = [
    {
      name: '[Content_Types].xml',
      data: Buffer.from(`${XML_HEADER}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    },
    {
      name: '_rels/.rels',
      data: Buffer.from(`${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    },
    {
      name: 'xl/workbook.xml',
      data: Buffer.from(`${XML_HEADER}
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${SHEET_NAMES.map((name, i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: Buffer.from(`${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    },
    { name: 'xl/styles.xml', data: Buffer.from(STYLES_XML) },
    { name: 'xl/worksheets/sheet1.xml', data: Buffer.from(reservationsSheet(table)) },
    { name: 'xl/worksheets/sheet2.xml', data: Buffer.from(summarySheet(table)) },
  ];
  return zipEntries(files, table.generatedAt);
}
