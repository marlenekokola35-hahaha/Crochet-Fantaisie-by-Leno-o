// Contrat de location (CDC RM-38, RM-39, D-14). Les données sont FIGÉES à l'émission : le PDF se régénère toujours à partir de cet
// instantané, jamais de la base du moment (un changement de tarif ou de réglage ne modifie pas un contrat émis, RM-04).
// Le TEXTE des conditions vient de la cliente (❓ H7) : src/content/rental-terms.ts reprend, en attendant, les règles déjà décidées.

export const CONTRACT_VERSION = 1;

export interface ContractLine {
  name: string;
  reference: string | null;
  size: string | null;
  rentalAmount: number;
  depositAmount: number;
  replacementValue: number | null;
}

export interface ContractData {
  version: number;
  issuedAt: string;
  reference: string;
  lessor: { storeName: string; legalName: string | null; phone: string | null };
  customer: { fullName: string; phone: string };
  delivery: { address: string; pickupAt: string; returnAt: string; slots: number };
  lines: ContractLine[];
  amounts: {
    rentalTotal: number;
    discountAmount: number;
    discountReason: string | null;
    /** null : frais « à confirmer » (RM-03). */
    deliveryFee: number | null;
    rentalNet: number;
    downPayment: number;
    balance: number;
    deposit: number;
    depositDueAt: string | null;
  };
  rules: { cancelRefundPercent: number; latePenaltyPercent: number; latePenaltyPerDay: number; depositRefundHours: number };
  /** Type de pièce vérifiée en main propre : ni copie ni numéro (P-05). */
  idType: string | null;
}

export interface ContractSource {
  issuedAt: Date;
  reference: string;
  storeName: string;
  legalName: string | null;
  storePhone: string | null;
  customerName: string;
  customerPhone: string;
  address: string;
  pickupAt: Date;
  returnAt: Date;
  slots: number;
  lines: ReadonlyArray<{ nameSnapshot: string; referenceSnapshot: string | null; sizeSnapshot: string | null; rentalAmount: number; depositAmount: number; replacementValueSnapshot: number | null }>;
  rentalTotal: number;
  discountAmount: number;
  discountReason: string | null;
  deliveryFee: number | null;
  downPayment: number;
  depositTotal: number;
  depositDueAt: Date | null;
  cancelRefundPercent: number;
  latePenaltyPercent: number;
  depositRefundHours: number;
  idType: string | null;
}

export function buildContractData(source: ContractSource): ContractData {
  const rentalNet = Math.max(0, source.rentalTotal - source.discountAmount);
  const downPayment = source.downPayment;
  return {
    version: CONTRACT_VERSION,
    issuedAt: source.issuedAt.toISOString(),
    reference: source.reference,
    lessor: { storeName: source.storeName, legalName: source.legalName, phone: source.storePhone },
    customer: { fullName: source.customerName, phone: source.customerPhone },
    delivery: { address: source.address, pickupAt: source.pickupAt.toISOString(), returnAt: source.returnAt.toISOString(), slots: source.slots },
    lines: source.lines.map((line) => ({
      name: line.nameSnapshot,
      reference: line.referenceSnapshot,
      size: line.sizeSnapshot,
      rentalAmount: line.rentalAmount,
      depositAmount: line.depositAmount,
      replacementValue: line.replacementValueSnapshot,
    })),
    amounts: {
      rentalTotal: source.rentalTotal,
      discountAmount: source.discountAmount,
      discountReason: source.discountReason,
      deliveryFee: source.deliveryFee,
      rentalNet,
      downPayment,
      balance: Math.max(0, rentalNet - downPayment) + (source.deliveryFee ?? 0),
      deposit: source.depositTotal,
      depositDueAt: source.depositDueAt ? source.depositDueAt.toISOString() : null,
    },
    rules: {
      cancelRefundPercent: source.cancelRefundPercent,
      latePenaltyPercent: source.latePenaltyPercent,
      latePenaltyPerDay: Math.round((source.depositTotal * source.latePenaltyPercent) / 100),
      depositRefundHours: source.depositRefundHours,
    },
    idType: source.idType,
  };
}

/** Un contrat figé doit avoir la forme attendue : on ne rend jamais un JSON inconnu (ancienne version, base modifiée à la main). */
export function parseContractData(value: unknown): ContractData | null {
  if (typeof value !== 'object' || value === null) return null;
  const data = value as Partial<ContractData>;
  const ok =
    data.version === CONTRACT_VERSION &&
    typeof data.issuedAt === 'string' &&
    typeof data.reference === 'string' &&
    Array.isArray(data.lines) &&
    typeof data.amounts === 'object' &&
    data.amounts !== null &&
    typeof data.delivery === 'object' &&
    data.delivery !== null &&
    typeof data.customer === 'object' &&
    data.customer !== null &&
    typeof data.lessor === 'object' &&
    data.lessor !== null &&
    typeof data.rules === 'object' &&
    data.rules !== null;
  return ok ? (value as ContractData) : null;
}

/** Les montants ou les dates ont-ils changé depuis l'émission ? Sert à proposer « Réémettre le contrat ». */
export function contractIsStale(frozen: ContractData, current: ContractData): boolean {
  return JSON.stringify({ ...frozen, issuedAt: '' }) !== JSON.stringify({ ...current, issuedAt: '' });
}
