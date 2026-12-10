import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildReservationExport, type ExportReservationInput } from '@/lib/rental/desk/export';
import { buildXlsx, columnLetter, crc32, escapeXml, excelSerial } from '@/server/export/xlsx';

/** Lit l'archive ZIP produite : répertoire central → { nom: contenu décompressé }, en vérifiant le CRC-32 de chaque fichier. */
function unzip(bytes: Uint8Array): Record<string, string> {
  const buffer = Buffer.from(bytes);
  const endAt = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(endAt).toBeGreaterThan(0);
  const count = buffer.readUInt16LE(endAt + 10);
  let offset = buffer.readUInt32LE(endAt + 16);
  const files: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    expect(buffer.readUInt32LE(offset)).toBe(0x02014b50);
    const crc = buffer.readUInt32LE(offset + 16);
    const packedSize = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const localAt = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    expect(buffer.readUInt32LE(localAt)).toBe(0x04034b50);
    const dataAt = localAt + 30 + buffer.readUInt16LE(localAt + 26) + buffer.readUInt16LE(localAt + 28);
    const data = inflateRawSync(buffer.subarray(dataAt, dataAt + packedSize));
    expect(data.length).toBe(size);
    expect(crc32(data)).toBe(crc);
    files[name] = data.toString('utf8');
    offset += 46 + nameLength;
  }
  return files;
}

const reservation = (patch: Partial<ExportReservationInput> = {}): ExportReservationInput => ({
  reference: 'LOC-AAAA0001',
  status: 'CLOSED',
  customerName: 'Awa Koné',
  customerPhone: '+2250700000001',
  dresses: [{ name: 'Robe Émeraude', size: '38' }],
  pickupAt: new Date('2027-03-10T10:00:00Z'),
  returnAt: new Date('2027-03-11T10:00:00Z'),
  rentalTotal: 25_000,
  discountAmount: 0,
  deliveryFee: null,
  downPayment: 12_500,
  depositTotal: 40_000,
  settlementValidated: true,
  payments: [{ kind: 'DOWN_PAYMENT', amount: 12_500, voidedAt: null }],
  ...patch,
});
const table = (reservations: ExportReservationInput[]) => buildReservationExport({ reservations, title: 'Crochet Fantaisie', period: 'du 1 mars 2027 au 31 mars 2027', scope: 'active', generatedAt: new Date('2027-04-01T08:30:00Z') });

describe('briques du classeur Excel', () => {
  it('CRC-32 : valeur de référence', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
    expect(crc32(Buffer.alloc(0))).toBe(0);
  });

  it('lettres de colonnes', () => {
    expect([0, 1, 25, 26, 27, 51, 52, 701, 702].map(columnLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
  });

  it('échappement XML : caractères spéciaux et caractères interdits', () => {
    expect(escapeXml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;\'&lt;/a&gt;');
    expect(escapeXml('a\u0000b\u0008c\u000bd')).toBe('abcd');
    expect(escapeXml('Émeraude — 😀')).toBe('Émeraude — 😀');
  });

  it('numéro de série Excel : 1970-01-01 = 25569, une demi-journée = 0,5', () => {
    expect(excelSerial(new Date('1970-01-01T00:00:00Z'))).toBe(25_569);
    expect(excelSerial(new Date('2027-03-15T12:00:00Z'))).toBe(46_461.5);
  });
});

describe('classeur des réservations', () => {
  it('produit une archive valide avec les fichiers d’un classeur et deux feuilles', () => {
    const files = unzip(buildXlsx(table([reservation()])));
    expect(Object.keys(files).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']);
    expect(files['xl/workbook.xml']).toContain('name="Réservations"');
    expect(files['xl/workbook.xml']).toContain('name="Résumé"');
  });

  it('feuille Réservations : en-tête, une ligne par réservation, montants numériques, dates en numéros de série, filtre', () => {
    const sheet = unzip(buildXlsx(table([reservation()])))['xl/worksheets/sheet1.xml'] as string;
    expect(sheet).toContain('<t xml:space="preserve">Encaissé hors caution</t>');
    expect(sheet).toContain('<t xml:space="preserve">LOC-AAAA0001</t>');
    expect(sheet).toContain('<t xml:space="preserve">Robe Émeraude (38)</t>');
    expect(sheet).toContain('<c r="H2" s="2"><v>25000</v></c>'); // Location
    expect(sheet).toContain(`<c r="F2" s="3"><v>${excelSerial(new Date('2027-03-10T10:00:00Z'))}</v></c>`); // Livraison
    expect(sheet).toContain('<t xml:space="preserve">à confirmer</t>'); // frais de livraison inconnus : du texte, jamais 0
    expect(sheet).toContain('<autoFilter ref="A1:Q2"/>');
    expect(sheet).toContain('state="frozen"');
  });

  it('un nom qui ressemble à une formule reste du texte (cellule littérale, jamais <f>)', () => {
    const sheet = unzip(buildXlsx(table([reservation({ customerName: '=HYPERLINK("http://x","clic")' })])))['xl/worksheets/sheet1.xml'] as string;
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain('=HYPERLINK(&quot;http://x&quot;,&quot;clic&quot;)');
    expect(sheet).toContain('t="inlineStr"');
  });

  it('sans réservation : l’en-tête seul, le filtre reste valide', () => {
    const sheet = unzip(buildXlsx(table([])))['xl/worksheets/sheet1.xml'] as string;
    expect(sheet).toContain('<autoFilter ref="A1:Q1"/>');
    expect(sheet).not.toContain('<row r="2"');
  });

  it('feuille Résumé : période, totaux hors caution et explication de la caution', () => {
    const summary = unzip(buildXlsx(table([reservation()])))['xl/worksheets/sheet2.xml'] as string;
    expect(summary).toContain('du 1 mars 2027 au 31 mars 2027');
    expect(summary).toContain('Encaissé hors caution (FCFA)');
    expect(summary).toContain('<v>12500</v>');
    expect(summary).toContain('La caution n’est pas du chiffre d’affaires');
    expect(summary).toContain('<mergeCell ref="A');
  });

  it('beaucoup de lignes : le fichier reste compact grâce à la compression', () => {
    const many = Array.from({ length: 500 }, (_, i) => reservation({ reference: `LOC-${String(i).padStart(8, '0')}` }));
    const bytes = buildXlsx(table(many));
    expect(bytes.length).toBeLessThan(120_000);
    expect(unzip(bytes)['xl/worksheets/sheet1.xml']).toContain('LOC-00000499');
  });
});
