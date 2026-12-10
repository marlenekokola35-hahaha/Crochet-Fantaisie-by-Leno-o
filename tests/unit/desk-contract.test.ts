import { describe, expect, it } from 'vitest';
import { buildContractData, contractIsStale, parseContractData, type ContractSource } from '@/lib/rental/desk/contract';
import { toPdfSafe, wrapText } from '@/lib/rental/desk/pdf-text';
import { contractClauses } from '@/content/rental-terms';

const source: ContractSource = {
  issuedAt: new Date('2027-02-01T08:00:00Z'),
  reference: 'LOC-7K3M9QXP',
  storeName: 'Crochet Fantaisie by Leno’o',
  legalName: null,
  storePhone: '+2250153505327',
  customerName: 'Awa Koné',
  customerPhone: '+2250700000000',
  address: 'Commerce\nrue 12',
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

describe('contrat de location (RM-38)', () => {
  const data = buildContractData(source);
  it('fige les montants : location nette, solde avec la livraison, caution à part', () => {
    expect(data.amounts).toMatchObject({ rentalNet: 20_000, downPayment: 10_000, balance: 10_500, deposit: 40_000, deliveryFee: 500 });
    expect(data.rules.latePenaltyPerDay).toBe(4_000);
  });
  it('ne contient ni copie ni numéro de pièce d’identité : seulement son type (P-05)', () => {
    expect(JSON.stringify(data)).not.toMatch(/numéro de pièce|idNumber/i);
    expect(data.idType).toBe('CNI');
  });
  it('frais de livraison « à confirmer » : jamais comptés comme 0 dans le contrat', () => {
    const open = buildContractData({ ...source, deliveryFee: null });
    expect(open.amounts.deliveryFee).toBeNull();
    expect(open.amounts.balance).toBe(10_000);
  });
  it('une donnée figée relue de la base est validée avant d’être rendue', () => {
    expect(parseContractData(JSON.parse(JSON.stringify(data)))).not.toBeNull();
    expect(parseContractData({ version: 99 })).toBeNull();
    expect(parseContractData(null)).toBeNull();
    expect(parseContractData('x')).toBeNull();
  });
  it('détecte qu’un montant a changé depuis l’émission (proposer de réémettre)', () => {
    expect(contractIsStale(data, buildContractData({ ...source, issuedAt: new Date('2027-02-02T08:00:00Z') }))).toBe(false);
    expect(contractIsStale(data, buildContractData({ ...source, deliveryFee: 1_000 }))).toBe(true);
  });
  it('les clauses reprennent les règles décidées et les réglages', () => {
    const text = contractClauses(data).join(' ').replace(/[\u202f\u00a0]/g, ' ');
    expect(text).toContain('10 % de la caution par jour');
    expect(text).toContain('4 000 FCFA par jour');
    expect(text).toContain('25 % de l’acompte');
    expect(text).toContain('24 h après le retour');
    expect(text).toContain('Bouaké uniquement');
  });
});

describe('texte du PDF', () => {
  it('remplace ce que la police standard ne sait pas écrire (espace fine insécable des montants, flèches)', () => {
    const out = toPdfSafe('25\u202f000\u00a0FCFA → retour ✓ œuvre « ok » ’');
    expect(out).toBe('25 000 FCFA -> retour x œuvre « ok » ’');
    expect(toPdfSafe('😀')).toBe('?');
  });
  it('garde les accents du français', () => {
    expect(toPdfSafe('Émeraude déjà reçue à Bouaké, ça va')).toBe('Émeraude déjà reçue à Bouaké, ça va');
  });
  it('coupe les lignes par mots et les mots trop longs', () => {
    const measure = (value: string): number => value.length * 10;
    expect(wrapText('un deux trois quatre', 90, measure)).toEqual(['un deux', 'trois', 'quatre']);
    expect(wrapText('abcdefghijkl', 50, measure).every((line) => line.length <= 5)).toBe(true);
    expect(wrapText('a\n\nb', 100, measure)).toEqual(['a', '', 'b']);
  });
});
