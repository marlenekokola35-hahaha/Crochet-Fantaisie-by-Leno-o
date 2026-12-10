import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildContractData, type ContractSource } from '@/lib/rental/desk/contract';
import { renderContractPdf } from '@/server/services/contract-pdf.service';

const source: ContractSource = {
  issuedAt: new Date('2027-02-01T08:00:00Z'),
  reference: 'LOC-7K3M9QXP',
  storeName: 'Crochet Fantaisie by Leno’o',
  legalName: null,
  storePhone: '+2250153505327',
  customerName: 'Awa Koné « Éloïse » œuvre',
  customerPhone: '+2250700000000',
  address: 'Commerce, rue 12 — près de la pharmacie ✓',
  pickupAt: new Date('2027-03-12T10:00:00Z'),
  returnAt: new Date('2027-03-13T10:00:00Z'),
  slots: 1,
  lines: [{ nameSnapshot: 'Robe Émeraude', referenceSnapshot: 'R001', sizeSnapshot: '38', rentalAmount: 25_000, depositAmount: 40_000, replacementValueSnapshot: 90_000 }],
  rentalTotal: 25_000,
  discountAmount: 5_000,
  discountReason: 'Première cliente',
  deliveryFee: 500,
  downPayment: 10_000,
  depositTotal: 40_000,
  depositDueAt: new Date('2027-02-26T10:00:00Z'),
  cancelRefundPercent: 25,
  latePenaltyPercent: 10,
  depositRefundHours: 24,
  idType: 'CNI',
};

describe('contrat PDF (RM-38)', () => {
  it('produit un vrai PDF A4, même avec des caractères que la police standard ne sait pas écrire', async () => {
    const bytes = await renderContractPdf(buildContractData(source));
    expect(Buffer.from(bytes.slice(0, 5)).toString('latin1')).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(doc.getTitle()).toContain('LOC-7K3M9QXP');
  });
  it('plusieurs robes et une adresse très longue : le texte passe à la page suivante au lieu de déborder', async () => {
    const many = { ...source, address: 'Quartier Commerce, '.repeat(30), lines: Array.from({ length: 12 }, (_, index) => ({ ...(source.lines[0] as (typeof source.lines)[number]), nameSnapshot: `Robe ${index + 1}` })) };
    const doc = await PDFDocument.load(await renderContractPdf(buildContractData(many)));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
  it('frais de livraison « à confirmer » et sans remise : s’écrit sans erreur', async () => {
    const bytes = await renderContractPdf(buildContractData({ ...source, deliveryFee: null, discountAmount: 0, discountReason: null, idType: null }));
    expect(bytes.length).toBeGreaterThan(1_000);
  });
});
