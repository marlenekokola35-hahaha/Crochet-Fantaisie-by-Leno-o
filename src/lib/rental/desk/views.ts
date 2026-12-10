import type { ReservationStatusValue, DepositStatusValue, InspectionOutcomeValue, InspectionStageValue, RentalPaymentKindValue, RentalPaymentMethodValue, RentalPaymentStatusValue, ChargeKind } from './labels';
import type { ChecklistItem, Transition } from './lifecycle';
import type { MessageKey } from './messages';

// Modèles de vue du back-office : ce que les pages serveur passent aux composants du navigateur. Dates en ISO, montants en FCFA entiers.

export interface InspectionView {
  id: string;
  stage: InspectionStageValue;
  photos: string[];
  outcome: InspectionOutcomeValue;
  damageAmount: number | null;
  cleaningAmount: number | null;
  notes: string | null;
  inspectedAt: string;
}

export interface ReservationItemView {
  id: string;
  name: string;
  reference: string | null;
  size: string | null;
  kind: 'AVAILABLE' | 'MADE_TO_MEASURE';
  rentalAmount: number;
  depositAmount: number;
  replacementValue: number | null;
  hasVariant: boolean;
  departure: InspectionView | null;
  returned: InspectionView | null;
}

export interface PaymentView {
  id: string;
  kind: RentalPaymentKindValue;
  method: RentalPaymentMethodValue;
  amount: number;
  receivedAt: string;
  providerRef: string | null;
  note: string | null;
  voided: boolean;
  voidReason: string | null;
  /** Retenue ou pénalité assessée par le décompte (non saisie à la main). */
  isCharge: boolean;
}

export interface LedgerView {
  rentalNet: number;
  rentalDue: number;
  deliveryFeeKnown: boolean;
  downPaymentReceived: number;
  rentalReceived: number;
  rentalRefunded: number;
  rentalOutstanding: number;
  downPaymentOutstanding: number;
  depositReceived: number;
  depositRefunded: number;
  depositOutstanding: number;
  chargesTotal: number;
  chargesFromDeposit: number;
  extraPaid: number;
  owedByCustomer: number;
  depositRefundable: number;
  paymentStatus: RentalPaymentStatusValue;
  depositStatus: DepositStatusValue;
}

export interface CancelProposalView {
  downPaymentRefund: number;
  depositRefund: number;
  total: number;
  keptFromDownPayment: number;
  balanceReceived: number;
  refundPercent: number;
}

export interface ChargeProposalView {
  kind: ChargeKind;
  itemId: string | null;
  itemName: string | null;
  amount: number | null;
  note: string;
}

export interface SettlementView {
  lateDays: number;
  latePerDay: number;
  latePercent: number;
  charges: ChargeProposalView[];
  missing: string[];
  /** Décompte déjà validé : les lignes enregistrées (non annulées). */
  validated: boolean;
  returnedAt: string;
  plannedReturnAt: string;
  refundDueAt: string | null;
  refundOverdue: boolean;
}

export interface WhatsappMessageView {
  key: MessageKey;
  label: string;
  text: string;
  url: string | null;
}

export interface HistoryView {
  fromStatus: ReservationStatusValue | null;
  toStatus: ReservationStatusValue;
  note: string | null;
  createdAt: string;
}

export interface ReservationDetailView {
  id: string;
  reference: string;
  status: ReservationStatusValue;
  createdAt: string;
  mode: string;
  occasion: string | null;
  pickupAt: string;
  returnAt: string;
  slots: number;
  /** Commune de livraison (absente des anciennes demandes). */
  commune: string | null;
  neighborhood: string;
  address: string;
  /** Position GPS facultative de la cliente ; null = « GPS manquant ». Donnée personnelle : réservée à l'admin. */
  deliveryPosition: { latitude: number; longitude: number } | null;
  holdUntil: string | null;
  depositDueAt: string | null;
  customer: { id: string; fullName: string; phone: string; email: string | null; anonymized: boolean };
  customerNote: string | null;
  internalNote: string | null;
  cancelReason: string | null;
  items: ReservationItemView[];
  amounts: { rentalTotal: number; discountAmount: number; discountReason: string | null; deliveryFee: number | null; downPayment: number; depositTotal: number };
  ledger: LedgerView;
  payments: PaymentView[];
  transitions: Transition[];
  deliveryChecklist: ChecklistItem[];
  closeChecklist: ChecklistItem[];
  canCancel: boolean;
  canExtendHold: boolean;
  cancelProposal: CancelProposalView | null;
  settlement: SettlementView | null;
  checks: { idChecked: boolean; idType: string | null; contractSigned: boolean };
  contract: { issued: boolean; issuedAt: string | null; signedAt: string | null; stale: boolean };
  messages: WhatsappMessageView[];
  history: HistoryView[];
  lateDays: number;
  deliveryZones: Array<{ name: string; fee: number }>;
  hasPaymentNumbers: boolean;
}

export interface ReservationRowView {
  id: string;
  reference: string;
  status: ReservationStatusValue;
  paymentStatus: RentalPaymentStatusValue;
  depositStatus: DepositStatusValue;
  customerName: string;
  customerPhone: string;
  dresses: string;
  pickupAt: string;
  returnAt: string;
  rentalTotal: number;
  holdUntil: string | null;
  createdAt: string;
  late: boolean;
}

// --- Planning (calendrier du back-office) ---

export interface PlanningOccupationView {
  id: string;
  type: 'RESERVATION' | 'BLOCK';
  reservationId: string | null;
  reference: string | null;
  status: string | null;
  reason: string | null;
  startsAt: string;
  blockedUntil: string;
}

export interface PlanningRowView {
  variantId: string;
  productName: string;
  productReference: string | null;
  size: string | null;
  active: boolean;
  cells: Array<{ day: number; state: 'FREE' | 'PARTIAL' | 'FULL'; type: 'RESERVATION' | 'BLOCK' | null; occupationId: string | null }>;
}

export interface PlanningView {
  month: string;
  label: string;
  previous: string;
  next: string;
  days: Array<{ day: number; letter: string; weekend: boolean; today: boolean }>;
  rows: PlanningRowView[];
  occupations: Record<string, PlanningOccupationView>;
  variants: Array<{ id: string; label: string }>;
}

// --- Écran « Aujourd'hui » ---

export interface TodayReservationView {
  id: string;
  reference: string;
  customerName: string;
  dresses: string;
  /** Date utile selon le bloc : livraison, retour, fin de blocage, échéance de la caution… */
  at: string | null;
  detail: string | null;
}

export interface TodayBlockView {
  count: number;
  items: TodayReservationView[];
}

export interface TodayView {
  generatedAt: string;
  requests: TodayBlockView;
  balances: TodayBlockView;
  deposits: TodayBlockView;
  deliveriesToday: TodayBlockView;
  returnsToday: TodayBlockView;
  lateReturns: TodayBlockView;
  inspections: TodayBlockView;
  refunds: TodayBlockView;
  creations: TodayBlockView;
  /** Chiffre d'affaires du mois en cours, hors caution (RM-25). */
  monthRevenue: number;
}

// --- Commandes de création ---

export interface CreationRowView {
  id: string;
  reference: string;
  status: string;
  customerName: string;
  customerPhone: string;
  title: string;
  totalAmount: number;
  received: number;
  createdAt: string;
  promisedAt: string | null;
}

export interface CreationDetailView {
  id: string;
  reference: string;
  status: string;
  customer: { fullName: string; phone: string; email: string | null };
  title: string;
  modelName: string | null;
  details: string | null;
  shipping: boolean;
  deliveryAddress: string | null;
  promisedAt: string | null;
  totalAmount: number;
  advanceAmount: number;
  videoSentAt: string | null;
  deliveredAt: string | null;
  cancelReason: string | null;
  internalNote: string | null;
  createdAt: string;
  summary: { received: number; advanceReceived: number; balanceReceived: number; refunded: number; outstanding: number; advanceOutstanding: number; fullyPaid: boolean };
  payments: Array<{ id: string; kind: string; method: string; amount: number; receivedAt: string; providerRef: string | null; note: string | null; voided: boolean; voidReason: string | null }>;
  transitions: Array<{ to: string; label: string; blocked: string[] }>;
  canCancel: boolean;
  history: Array<{ fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }>;
}
