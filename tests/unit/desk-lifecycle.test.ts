import { describe, expect, it } from 'vitest';
import { canCancel, closeChecklist, deliveryChecklist, findTransition, transitionsFor, type LifecycleItem, type LifecycleReservation } from '@/lib/rental/desk/lifecycle';
import { summarizeLedger, type LedgerLine, type LedgerReservation } from '@/lib/rental/desk/ledger';
import { checkPhotoCount } from '@/lib/rental/desk/inspection';

const item = (patch: Partial<LifecycleItem> = {}): LifecycleItem => ({ id: 'i1', name: 'Robe Émeraude', size: '38', kind: 'AVAILABLE', hasVariant: true, departurePhotos: 3, returnInspected: true, ...patch });
const res = (patch: Partial<LifecycleReservation> = {}): LifecycleReservation => ({ status: 'READY', idChecked: true, contractSigned: true, settlementValidated: true, items: [item()], ...patch });
const money = (patch: Partial<LedgerReservation> = {}): LedgerReservation => ({ status: 'READY', rentalTotal: 25_000, discountAmount: 0, deliveryFee: 500, downPayment: 12_500, depositTotal: 40_000, settlementValidated: true, ...patch });
const line = (kind: LedgerLine['kind'], amount: number): LedgerLine => ({ kind, amount, voided: false });
const PAID: LedgerLine[] = [line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000)];
const summary = (lines: LedgerLine[], patch: Partial<LedgerReservation> = {}) => summarizeLedger(money(patch), lines);

describe('liste des conditions de remise (D-32, D-39, RM-29)', () => {
  it('tout est réuni : la livraison est possible', () => {
    const checklist = deliveryChecklist(res(), summary(PAID), 40_000);
    expect(checklist.every((entry) => entry.ok)).toBe(true);
    expect(findTransition(res(), summary(PAID), 40_000, 'PICKED_UP')?.blocked).toEqual([]);
  });
  it('la robe n’est jamais remise sans caution reçue (D-32)', () => {
    const lines = [line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000)];
    const blocked = findTransition(res(), summary(lines), 40_000, 'PICKED_UP')?.blocked ?? [];
    expect(blocked.length).toBeGreaterThan(0);
    expect(deliveryChecklist(res(), summary(lines), 40_000).find((entry) => entry.key === 'deposit')?.ok).toBe(false);
  });
  it('100 % de la location payée avant l’essayage (D-39)', () => {
    const lines = [line('DOWN_PAYMENT', 12_500), line('DEPOSIT_RECEIVED', 40_000)];
    expect(deliveryChecklist(res(), summary(lines), 40_000).find((entry) => entry.key === 'paid')?.ok).toBe(false);
  });
  it('les frais de livraison « à confirmer » bloquent la remise tant qu’ils ne sont pas fixés', () => {
    const lines = [line('DOWN_PAYMENT', 12_500), line('BALANCE', 12_500), line('DEPOSIT_RECEIVED', 40_000)];
    const result = deliveryChecklist(res(), summary(lines, { deliveryFee: null }), 40_000);
    expect(result.find((entry) => entry.key === 'delivery-fee')?.ok).toBe(false);
    expect(result.find((entry) => entry.key === 'paid')?.ok).toBe(true);
  });
  it('pièce d’identité, contrat signé et au moins 2 photos de départ par robe', () => {
    const checklist = deliveryChecklist(res({ idChecked: false, contractSigned: false, items: [item({ departurePhotos: 1 })] }), summary(PAID), 40_000);
    expect(checklist.filter((entry) => !entry.ok).map((entry) => entry.key)).toEqual(['id', 'contract', 'departure-photos']);
  });
  it('2 à 6 photos par contrôle', () => {
    expect(checkPhotoCount(1).ok).toBe(false);
    expect(checkPhotoCount(2).ok).toBe(true);
    expect(checkPhotoCount(6).ok).toBe(true);
    expect(checkPhotoCount(7).ok).toBe(false);
  });
});

describe('passages de statut', () => {
  it('une robe disponible : Confirmée → Prête → Livrée → Rendue → Clôturée', () => {
    expect(transitionsFor(res({ status: 'CONFIRMED' }), summary(PAID), 40_000).map((t) => t.to)).toEqual(['READY']);
    expect(transitionsFor(res({ status: 'READY' }), summary(PAID), 40_000).map((t) => t.to)).toEqual(['PICKED_UP']);
    expect(transitionsFor(res({ status: 'PICKED_UP' }), summary(PAID), 40_000).map((t) => t.to)).toEqual(['RETURNED']);
    expect(transitionsFor(res({ status: 'RETURNED' }), summary(PAID), 40_000).map((t) => t.to)).toEqual(['CLOSED']);
  });
  it('une robe sur mesure passe par la confection avant d’être prête', () => {
    const made = res({ status: 'CONFIRMED', items: [item({ kind: 'MADE_TO_MEASURE' })] });
    const options = transitionsFor(made, summary(PAID), 40_000);
    expect(options.map((t) => t.to)).toEqual(['IN_PRODUCTION', 'READY']);
    expect(options.find((t) => t.to === 'READY')?.blocked.length).toBe(1);
    expect(transitionsFor({ ...made, status: 'IN_PRODUCTION' }, summary(PAID), 40_000).map((t) => t.to)).toEqual(['READY']);
  });
  it('« Confirmée » n’est jamais proposé à la main : la réservation se confirme à la réception de l’acompte', () => {
    for (const status of ['REQUESTED', 'CONFIRMED', 'READY'] as const) {
      expect(transitionsFor(res({ status }), summary(PAID), 40_000).some((t) => t.to === 'CONFIRMED')).toBe(false);
    }
  });
  it('aucun passage depuis un statut final, aucun saut d’étape', () => {
    for (const status of ['CLOSED', 'EXPIRED', 'CANCELLED', 'REQUESTED'] as const) expect(transitionsFor(res({ status }), summary(PAID), 40_000)).toEqual([]);
    expect(findTransition(res({ status: 'CONFIRMED' }), summary(PAID), 40_000, 'CLOSED')).toBeNull();
    expect(findTransition(res({ status: 'READY' }), summary(PAID), 40_000, 'RETURNED')).toBeNull();
  });
  it('annulation possible seulement avant la livraison', () => {
    for (const status of ['REQUESTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'] as const) expect(canCancel(status)).toBe(true);
    for (const status of ['PICKED_UP', 'RETURNED', 'CLOSED', 'EXPIRED', 'CANCELLED'] as const) expect(canCancel(status)).toBe(false);
  });
});

describe('conditions de clôture (RM-30, RM-32)', () => {
  const returned = { status: 'RETURNED' as const };
  it('contrôle fait, décompte validé, caution rendue, rien dû : on peut clôturer', () => {
    const lines = [...PAID, line('DEPOSIT_REFUNDED', 40_000)];
    const result = closeChecklist(res(returned), summary(lines, returned));
    expect(result.every((entry) => entry.ok)).toBe(true);
  });
  it('caution encore à rendre, décompte non validé ou contrôle manquant : on ne clôture pas', () => {
    const open = closeChecklist(res({ ...returned, settlementValidated: false, items: [item({ returnInspected: false })] }), summary(PAID, returned));
    expect(open.filter((entry) => !entry.ok).map((entry) => entry.key)).toEqual(['return-inspection', 'settlement', 'deposit-settled']);
  });
  it('un complément encore dû bloque la clôture', () => {
    const lines = [line('DOWN_PAYMENT', 12_500), line('BALANCE', 13_000), line('DEPOSIT_RECEIVED', 40_000), line('DAMAGE_WITHHELD', 50_000)];
    const result = closeChecklist(res(returned), summary(lines, returned));
    expect(result.find((entry) => entry.key === 'owed')?.ok).toBe(false);
    expect(result.find((entry) => entry.key === 'deposit-settled')?.ok).toBe(true);
  });
});
