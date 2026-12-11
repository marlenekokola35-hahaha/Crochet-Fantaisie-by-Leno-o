import { vi } from 'vitest';

// Base SIMULÉE en mémoire pour tester l'orchestration du back-office des réservations (aucun PostgreSQL requis) : on y rejoue des parcours
// entiers (payer → confirmer → livrer → retour → décompte → restitution → clôture) en lisant ce que le service a réellement écrit.
// Elle ne remplace pas les vérifications sur PostgreSQL (contrainte d'exclusion, verrou de ligne) listées dans le README.

type Json = Record<string, unknown>;
let counter = 0;
const nextId = (prefix: string): string => `${prefix}_${++counter}`;

export interface FakeItem {
  id: string;
  productId: string;
  variantId: string | null;
  kind: 'AVAILABLE' | 'MADE_TO_MEASURE';
  customMeasurements: unknown;
  nameSnapshot: string;
  referenceSnapshot: string | null;
  sizeSnapshot: string | null;
  rentalAmount: number;
  depositAmount: number;
  replacementValueSnapshot: number | null;
  inspections: Array<Json & { id: string; stage: 'DEPARTURE' | 'RETURN' }>;
}

export interface FakeWorld {
  reservation: Json & { id: string; status: string };
  items: FakeItem[];
  payments: Array<Json & { id: string; kind: string; amount: number; voidedAt: Date | null }>;
  history: Json[];
  audit: Json[];
  occupations: Json[];
  variants: Json[];
  settings: Json;
  /** Lignes `EmailNotification` mises en file (lot C). */
  emails: Json[];
}

export const SETTINGS = {
  storeName: 'Crochet Fantaisie',
  sellerWhatsApp: '+2250153505327',
  legalName: null,
  contactPhone: null,
  paymentNumbers: { wave: '+2250153505327' },
  depositRefundHours: 24,
  downPaymentPercent: 50,
  cancelRefundPercent: 25,
  latePenaltyPercent: 10,
  minLeadDaysAvailable: 7,
  minLeadDaysCustom: 30,
  depositDueDaysAvailable: 14,
  depositDueDaysCustom: 30,
  holdHours: 48,
  creationAdvancePercent: 50,
};

export function makeWorld(overrides: { reservation?: Json; items?: Array<Partial<FakeItem>> } = {}): FakeWorld {
  const items: FakeItem[] = (overrides.items ?? [{}]).map((patch, index) => ({
    id: `item_${index + 1}`,
    productId: 'prod_1',
    variantId: `var_${index + 1}`,
    kind: 'AVAILABLE',
    customMeasurements: null,
    nameSnapshot: 'Robe Émeraude',
    referenceSnapshot: 'R001',
    sizeSnapshot: '38',
    rentalAmount: 25_000,
    depositAmount: 40_000,
    replacementValueSnapshot: 90_000,
    inspections: [],
    ...patch,
  }));
  return {
    reservation: {
      id: 'res_1',
      reference: 'LOC-7K3M9QXP',
      status: 'REQUESTED',
      paymentStatus: 'DOWN_PAYMENT_DUE',
      depositStatus: 'NOT_DUE',
      mode: 'EVENT',
      occasion: null,
      pickupAt: new Date('2027-03-12T10:00:00Z'),
      returnAt: new Date('2027-03-13T10:00:00Z'),
      deliveryAddress: 'Commerce\nrue 12',
      rentalTotal: 25_000,
      discountAmount: 0,
      discountReason: null,
      deliveryFee: 500,
      downPayment: 12_500,
      balance: 12_500,
      depositTotal: 40_000,
      depositDueAt: new Date('2027-02-26T10:00:00Z'),
      holdUntil: new Date('2027-02-03T10:00:00Z'),
      idChecked: false,
      idType: null,
      contractData: null,
      contractIssuedAt: null,
      contractSignedAt: null,
      customerNote: null,
      internalNote: null,
      cancelledAt: null,
      cancelReason: null,
      pickedUpAt: null,
      returnedAt: null,
      closedAt: null,
      settlementValidatedAt: null,
      depositRefundDueAt: null,
      createdAt: new Date('2027-02-01T10:00:00Z'),
      customer: { id: 'cus_1', fullName: 'Awa Koné', phone: '+2250700000000', email: null, anonymizedAt: null },
      ...overrides.reservation,
    },
    items,
    payments: [],
    history: [],
    audit: [],
    occupations: items.filter((item) => item.variantId).map((item) => ({ id: nextId('occ'), variantId: item.variantId, reservationItemId: item.id, releasedAt: null, type: 'RESERVATION' })),
    variants: [],
    settings: { ...SETTINGS },
    emails: [],
  };
}

const matches = (record: Json, where: Json): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition !== null && typeof condition === 'object' && !(condition instanceof Date) && 'in' in (condition as Json)) return ((condition as { in: unknown[] }).in).includes(record[key]);
    return record[key] === condition;
  });

/** Construit le faux client Prisma (transaction comprise) au-dessus d'un monde en mémoire. */
export function makeFakeDb(world: FakeWorld) {
  const composed = () => ({
    ...world.reservation,
    items: world.items,
    payments: [...world.payments].sort((a, b) => (a.receivedAt as Date).getTime() - (b.receivedAt as Date).getTime()),
    history: [...world.history].reverse(),
  });
  const tx = {
    $queryRaw: vi.fn(async () => [{ id: world.reservation.id }]),
    reservation: {
      findUnique: vi.fn(async () => composed()),
      update: vi.fn(async ({ data }: { data: Json }) => {
        Object.assign(world.reservation, data);
        return composed();
      }),
    },
    reservationPayment: {
      create: vi.fn(async ({ data }: { data: Json }) => {
        const row = { id: nextId('pay'), voidedAt: null, voidReason: null, providerRef: null, note: null, receivedAt: new Date(), ...data } as unknown as FakeWorld["payments"][number];
        world.payments.push(row);
        return row;
      }),
      createMany: vi.fn(async ({ data }: { data: Json[] }) => {
        for (const entry of data) world.payments.push({ id: nextId('pay'), voidedAt: null, voidReason: null, providerRef: null, note: null, receivedAt: new Date(), ...entry } as unknown as FakeWorld["payments"][number]);
        return { count: data.length };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Json }) => {
        const row = world.payments.find((payment) => payment.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Json; data: Json }) => {
        const rows = world.payments.filter((payment) => matches(payment, where));
        for (const row of rows) Object.assign(row, data);
        return { count: rows.length };
      }),
    },
    reservationStatusHistory: {
      create: vi.fn(async ({ data }: { data: Json }) => {
        world.history.push({ createdAt: new Date(), ...data });
        return data;
      }),
    },
    emailNotification: {
      // Comme ON CONFLICT DO NOTHING sur dedupeKey : un doublon est ignoré, jamais une erreur.
      createMany: vi.fn(async ({ data }: { data: Json[]; skipDuplicates?: boolean }) => {
        let count = 0;
        for (const row of data) {
          if (world.emails.some((email) => email.dedupeKey === row.dedupeKey)) continue;
          world.emails.push(row);
          count += 1;
        }
        return { count };
      }),
    },
    adminAuditLog: {
      create: vi.fn(async ({ data }: { data: Json }) => {
        world.audit.push(data);
        return data;
      }),
    },
    adminUser: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (where.id === 'admin-1' ? { id: 'admin-1' } : null)) },
    storeSettings: { findUnique: vi.fn(async () => world.settings) },
    occupation: {
      create: vi.fn(async ({ data }: { data: Json }) => {
        const row = { id: nextId('occ'), releasedAt: null, ...data };
        world.occupations.push(row);
        return row;
      }),
      updateMany: vi.fn(async ({ data }: { data: Json }) => {
        for (const occupation of world.occupations) if (occupation.releasedAt === null) Object.assign(occupation, data);
        return { count: world.occupations.length };
      }),
    },
    productVariant: {
      create: vi.fn(async ({ data }: { data: Json }) => {
        const row = { id: nextId('var'), bufferHours: 24, ...data };
        world.variants.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Json }) => {
        const row = world.variants.find((variant) => variant.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      }),
    },
    reservationItem: {
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Json }) => {
        const item = world.items.find((entry) => entry.id === where.id);
        if (item) Object.assign(item, data);
        return item;
      }),
    },
    inspection: {
      upsert: vi.fn(async ({ where, create, update }: { where: { reservationItemId_stage: { reservationItemId: string; stage: 'DEPARTURE' | 'RETURN' } }; create: Json; update: Json }) => {
        const key = where.reservationItemId_stage;
        const item = world.items.find((entry) => entry.id === key.reservationItemId) as FakeItem;
        const existing = item.inspections.find((inspection) => inspection.stage === key.stage);
        if (existing) return Object.assign(existing, update);
        const row = { id: nextId('insp'), ...create } as FakeItem['inspections'][number];
        item.inspections.push(row);
        return row;
      }),
    },
    deliveryZone: { findMany: vi.fn(async () => []) },
  };
  const prisma = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  return { tx, prisma };
}
