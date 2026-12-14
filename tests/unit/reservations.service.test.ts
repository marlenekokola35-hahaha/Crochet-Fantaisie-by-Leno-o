import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RESERVATION_REFERENCE_PATTERN } from '@/lib/constants/reservation';
import { reservationInputSchema, quoteInputSchema } from '@/lib/validation/reservation.schema';
import { HttpError } from '@/server/http';

// Le service tourne ici contre une base SIMULÉE (aucun PostgreSQL requis) : on vérifie la logique — relecture des tarifs, calcul des dates,
// blocage de la robe dans la transaction, libération des demandes expirées, idempotence, collisions. Le comportement réel de PostgreSQL
// (contrainte d'exclusion `occupation_no_overlap`) se vérifie avec la liste « à tester à la main » du README.
const { tx, prismaMock } = vi.hoisted(() => {
  const tx = {
    storeSettings: { findUnique: vi.fn() },
    productVariant: { findMany: vi.fn() },
    occupation: { findMany: vi.fn(), updateMany: vi.fn() },
    reservation: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    reservationStatusHistory: { createMany: vi.fn() },
    customer: { upsert: vi.fn() },
  };
  const prismaMock = { ...tx, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  return { tx, prismaMock };
});
vi.mock('@/server/db', () => ({ prisma: prismaMock }));
const { logInfo } = vi.hoisted(() => ({ logInfo: vi.fn() }));
vi.mock('@/server/logger', () => ({ logInfo, logError: vi.fn() }));

const { createReservation, decoyReservation, getReservationConfirmation, isExclusionViolation, joinDeliveryAddress, quoteReservation, releaseExpiredHolds, splitDeliveryAddress } = await import(
  '@/server/services/reservations.service'
);

const at = (iso: string) => new Date(`2026-${iso}:00Z`);
const NOW = at('11-30T09:00');
const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';

const SETTINGS = {
  storeName: 'Crochet Fantaisie',
  sellerWhatsApp: '+225 07 00 00 00 00',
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

const variant = (overrides: Record<string, unknown> = {}, product: Record<string, unknown> = {}) => ({
  id: 'var_1',
  label: '38',
  size: '38',
  bufferHours: 24,
  product: { id: 'prod_1', name: 'Robe Aurore', reference: 'R001', price24h: 25000, pricePerExtraDay: 15000, depositAmount: 40000, replacementValue: 120000, ...product },
  ...overrides,
});

const input = (overrides: Record<string, unknown> = {}) =>
  reservationInputSchema.parse({
    idempotencyKey: KEY,
    items: [{ variantId: 'var_1' }],
    pickupDay: '2026-12-20',
    pickupTime: '10:00',
    slots: 1,
    fullName: 'Awa Koné',
    phoneDialCode: '225',
    phone: '07 00 00 00 00',
    commune: 'Bouaké',
    neighborhood: 'Commerce',
    address: 'Rue du marché',
    termsAccepted: true,
    infoConfirmed: true,
    ...overrides,
  });

/** Ligne renvoyée par la base pour une demande déjà enregistrée. */
const stored = (overrides: Record<string, unknown> = {}) => ({
  reference: 'LOC-7K3M9QXP',
  status: 'REQUESTED',
  createdAt: NOW,
  pickupAt: at('12-20T10:00'),
  returnAt: at('12-21T10:00'),
  deliveryAddress: 'Commerce\nRue du marché',
  rentalTotal: 25000,
  downPayment: 12500,
  balance: 12500,
  depositTotal: 40000,
  depositDueAt: at('12-06T10:00'),
  holdUntil: at('12-02T09:00'),
  customer: { fullName: 'Awa Koné', phone: '+2250700000000' },
  items: [{ variantId: 'var_1', nameSnapshot: 'Robe Aurore', referenceSnapshot: 'R001', sizeSnapshot: '38', rentalAmount: 25000, depositAmount: 40000 }],
  ...overrides,
});

const createdData = () => (tx.reservation.create.mock.calls[0]?.[0] as { data: Record<string, any> }).data;

beforeEach(() => {
  vi.clearAllMocks();
  tx.storeSettings.findUnique.mockResolvedValue(SETTINGS);
  tx.productVariant.findMany.mockResolvedValue([variant()]);
  tx.occupation.findMany.mockResolvedValue([]);
  tx.occupation.updateMany.mockResolvedValue({ count: 0 });
  tx.reservation.findMany.mockResolvedValue([]);
  tx.reservation.findUnique.mockResolvedValue(null);
  tx.reservation.updateMany.mockResolvedValue({ count: 0 });
  tx.reservation.create.mockImplementation(async () => stored());
  tx.reservationStatusHistory.createMany.mockResolvedValue({ count: 0 });
  tx.customer.upsert.mockResolvedValue({ id: 'cus_1' });
  prismaMock.$transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx));
});

describe('création d’une demande : enregistrement et blocage de la robe (RM-10, RM-13, RM-15)', () => {
  it('enregistre la demande, ses lignes et l’occupation de la robe dans la MÊME transaction', async () => {
    const { reservation, created } = await createReservation(input(), NOW);

    expect(created).toBe(true);
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    const data = createdData();
    expect(data.reference).toMatch(RESERVATION_REFERENCE_PATTERN);
    expect(data).toMatchObject({
      idempotencyKey: KEY,
      customerId: 'cus_1',
      mode: 'EVENT',
      status: 'REQUESTED',
      pickupAt: at('12-20T10:00'),
      returnAt: at('12-21T10:00'),
      deliveryAddress: 'Commerce\nRue du marché',
      rentalTotal: 25000,
      downPayment: 12500,
      balance: 12500,
      depositTotal: 40000,
      termsAcceptedAt: NOW,
    });
    // RM-13 : la robe est bloquée 48 h tant que l'acompte n'est pas reçu.
    expect(data.holdUntil).toEqual(at('12-02T09:00'));
    // RM-27 : caution due 14 jours avant la livraison.
    expect(data.depositDueAt).toEqual(at('12-06T10:00'));
    // RM-10 / RM-09 : occupation du retrait au retour + battement de 24 h.
    expect(data.items.create).toHaveLength(1);
    expect(data.items.create[0].occupations.create).toEqual([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), type: 'RESERVATION' }]);
    expect(data.history.create).toEqual([{ fromStatus: null, toStatus: 'REQUESTED', note: 'Demande envoyée depuis le site.' }]);
    expect(reservation.reference).toBe('LOC-7K3M9QXP');
    expect(logInfo).toHaveBeenCalledWith('reservation.created', expect.objectContaining({ reference: expect.any(String) }));
  });

  it('enregistre la commune et la position GPS facultative (maj 9)', async () => {
    await createReservation(input({ commune: 'Bouaké', deliveryLatitude: 7.69, deliveryLongitude: -5.03 }), NOW);
    expect(createdData()).toMatchObject({ deliveryCommune: 'Bouaké', deliveryLatitude: 7.69, deliveryLongitude: -5.03 });
  });

  it('sans position GPS, la demande est enregistrée avec des coordonnées nulles (GPS facultatif)', async () => {
    await createReservation(input(), NOW);
    expect(createdData()).toMatchObject({ deliveryCommune: 'Bouaké', deliveryLatitude: null, deliveryLongitude: null });
  });

  it('renvoie la commune de la demande enregistrée, jamais la position', async () => {
    tx.reservation.create.mockImplementation(async () => stored({ deliveryCommune: 'Bouaké', deliveryLatitude: 7.69, deliveryLongitude: -5.03 }));
    const { reservation } = await createReservation(input(), NOW);
    expect(reservation.commune).toBe('Bouaké');
    expect(JSON.stringify(reservation)).not.toContain('7.69');
  });

  it('retrouve ou crée la fiche cliente par téléphone (RM-17)', async () => {
    await createReservation(input({ email: 'awa@example.com' }), NOW);
    expect(tx.customer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { phone: '+2250700000000' },
        create: { fullName: 'Awa Koné', phone: '+2250700000000', email: 'awa@example.com' },
        update: { trashedAt: null, fullName: 'Awa Koné', email: 'awa@example.com' },
      }),
    );
  });

  it('garde un instantané du nom, de la taille et des tarifs (RM-04)', async () => {
    await createReservation(input(), NOW);
    expect(createdData().items.create[0]).toMatchObject({
      productId: 'prod_1',
      variantId: 'var_1',
      kind: 'AVAILABLE',
      nameSnapshot: 'Robe Aurore',
      referenceSnapshot: 'R001',
      sizeSnapshot: '38',
      price24hSnapshot: 25000,
      pricePerExtraDaySnapshot: 15000,
      rentalAmount: 25000,
      depositAmount: 40000,
      replacementValueSnapshot: 120000,
    });
  });

  it('calcule tout depuis la base : deux jours = base + une tranche supplémentaire (RM-02, RM-06)', async () => {
    await createReservation(input({ slots: 2 }), NOW);
    const data = createdData();
    expect(data.returnAt).toEqual(at('12-22T10:00'));
    expect(data.rentalTotal).toBe(40000);
    expect(data.downPayment).toBe(20000);
    expect(data.items.create[0].occupations.create[0].blockedUntil).toEqual(at('12-23T10:00'));
  });

  it('plusieurs robes, mêmes dates : une ligne et une occupation chacune (RM-18, P-08)', async () => {
    tx.productVariant.findMany.mockResolvedValue([variant(), variant({ id: 'var_2', label: 'Standard', size: 'Standard' }, { id: 'prod_2', name: 'Robe Dorée', reference: 'R002', price24h: 18000, depositAmount: 30000 })]);
    await createReservation(input({ items: [{ variantId: 'var_2' }, { variantId: 'var_1' }] }), NOW);
    const data = createdData();
    // Même ordre que la demande.
    expect(data.items.create.map((line: { variantId: string }) => line.variantId)).toEqual(['var_2', 'var_1']);
    expect(data.items.create.every((line: { occupations: { create: unknown[] } }) => line.occupations.create.length === 1)).toBe(true);
    expect(data.rentalTotal).toBe(43000);
    expect(data.depositTotal).toBe(70000);
  });

  it('une taille absente garde l’étiquette de l’exemplaire pour l’instantané', async () => {
    tx.productVariant.findMany.mockResolvedValue([variant({ size: null, label: 'Unique' })]);
    await createReservation(input(), NOW);
    expect(createdData().items.create[0].sizeSnapshot).toBe('Unique');
  });

  it('ne lit que les exemplaires actifs d’une robe publiée de location', async () => {
    await createReservation(input(), NOW);
    expect(tx.productVariant.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['var_1'] }, isActive: true, product: { status: 'PUBLISHED', kind: 'RENTAL' } } }));
  });

  it('renvoie un récapitulatif avec le message WhatsApp prêt à envoyer, sans numéro de paiement (RM-26, RM-40)', async () => {
    const { reservation } = await createReservation(input(), NOW);
    expect(reservation).toMatchObject({ reference: 'LOC-7K3M9QXP', status: 'REQUESTED', slots: 1, neighborhood: 'Commerce', address: 'Rue du marché', rentalTotal: 25000 });
    expect(reservation.lines).toEqual([{ name: 'Robe Aurore', reference: 'R001', size: '38', rentalAmount: 25000, depositAmount: 40000 }]);
    expect(reservation.whatsappUrl?.startsWith('https://wa.me/2250700000000?text=')).toBe(true);
    expect(decodeURIComponent(reservation.whatsappUrl ?? '')).toContain('LOC-7K3M9QXP');
  });
});

describe('création d’une demande : dates refusées', () => {
  it('dates déjà prises : 409, rien n’est enregistré (RM-10)', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-19T10:00'), blockedUntil: at('12-21T10:00'), reservationItem: { reservation: { status: 'CONFIRMED', holdUntil: null } } }]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
    expect(tx.reservation.create).not.toHaveBeenCalled();
    expect(tx.customer.upsert).not.toHaveBeenCalled();
  });

  it('le battement compte : une robe rendue le 19 à 10 h n’est livrable que le 20 à 10 h (RM-49)', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-18T10:00'), blockedUntil: at('12-20T10:00'), reservationItem: { reservation: { status: 'CONFIRMED', holdUntil: null } } }]);
    await expect(createReservation(input({ pickupTime: '09:00' }), NOW)).rejects.toMatchObject({ status: 409 });
    tx.reservation.create.mockClear();
    await expect(createReservation(input({ pickupTime: '10:00' }), NOW)).resolves.toMatchObject({ created: true });
    expect(tx.reservation.create).toHaveBeenCalledTimes(1);
  });

  it('une demande non payée dont le délai est dépassé ne bloque plus la robe (RM-13)', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), reservationItem: { reservation: { status: 'REQUESTED', holdUntil: at('11-29T09:00') } } }]);
    await expect(createReservation(input(), NOW)).resolves.toMatchObject({ created: true });
  });

  it('une demande non payée encore dans son délai bloque la robe (RM-51)', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), reservationItem: { reservation: { status: 'REQUESTED', holdUntil: at('12-01T09:00') } } }]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 409 });
  });

  it('un blocage posé par Leno’o (sans réservation) n’expire jamais', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), reservationItem: null }]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 409 });
  });

  it('trop proche : 422 sur la date de livraison, avec le premier jour possible (RM-12)', async () => {
    const error = await createReservation(input({ pickupDay: '2026-12-03' }), NOW).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 422, code: 'VALIDATION_ERROR' });
    expect((error as HttpError).fields?.['pickupDay']?.[0]).toContain('7 décembre 2026');
    expect(tx.reservation.create).not.toHaveBeenCalled();
  });

  it('exemplaire retiré, désactivé ou robe dépubliée entre-temps : 409', async () => {
    tx.productVariant.findMany.mockResolvedValue([]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
  });

  it('deux tailles de la même robe dans une demande : 422', async () => {
    tx.productVariant.findMany.mockResolvedValue([variant(), variant({ id: 'var_2', label: '40', size: '40' })]);
    await expect(createReservation(input({ items: [{ variantId: 'var_1' }, { variantId: 'var_2' }] }), NOW)).rejects.toMatchObject({ status: 422 });
  });

  it('tarif, tarif des jours supplémentaires ou caution absents : 422, jamais deviné (RM-03, D-32)', async () => {
    tx.productVariant.findMany.mockResolvedValue([variant({}, { price24h: null })]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 422 });
    tx.productVariant.findMany.mockResolvedValue([variant({}, { pricePerExtraDay: null })]);
    await expect(createReservation(input({ slots: 2 }), NOW)).rejects.toMatchObject({ status: 422 });
    await expect(createReservation(input({ slots: 1 }), NOW)).resolves.toMatchObject({ created: true });
    tx.productVariant.findMany.mockResolvedValue([variant({}, { depositAmount: null })]);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 422 });
  });

  it('boutique non configurée : 503', async () => {
    tx.storeSettings.findUnique.mockResolvedValue(null);
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 503 });
  });
});

describe('libération des demandes expirées (RM-13, RM-51)', () => {
  it('à la création, libère d’abord les demandes expirées des exemplaires concernés', async () => {
    tx.reservation.findMany.mockResolvedValue([{ id: 'res_old' }]);
    await createReservation(input(), NOW);
    expect(tx.reservation.findMany).toHaveBeenCalledWith({ where: { status: 'REQUESTED', holdUntil: { lte: NOW }, items: { some: { variantId: { in: ['var_1'] } } } }, select: { id: true } });
    expect(tx.occupation.updateMany).toHaveBeenCalledWith({ where: { releasedAt: null, reservationItem: { reservationId: { in: ['res_old'] } } }, data: { releasedAt: NOW } });
    expect(tx.reservation.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['res_old'] }, status: 'REQUESTED' }, data: { status: 'EXPIRED' } });
    expect(tx.reservationStatusHistory.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ reservationId: 'res_old', fromStatus: 'REQUESTED', toStatus: 'EXPIRED' })] });
  });

  it('la libération a lieu AVANT l’enregistrement de la nouvelle demande', async () => {
    const order: string[] = [];
    tx.occupation.updateMany.mockImplementation(async () => (order.push('release'), { count: 1 }));
    tx.reservation.findMany.mockResolvedValue([{ id: 'res_old' }]);
    tx.reservation.create.mockImplementation(async () => (order.push('create'), stored()));
    await createReservation(input(), NOW);
    expect(order).toEqual(['release', 'create']);
  });

  it('rien d’expiré : aucune écriture', async () => {
    await expect(releaseExpiredHolds(tx, NOW)).resolves.toBe(0);
    expect(tx.occupation.updateMany).not.toHaveBeenCalled();
    expect(tx.reservation.updateMany).not.toHaveBeenCalled();
    expect(tx.reservationStatusHistory.createMany).not.toHaveBeenCalled();
  });

  it('sans filtre d’exemplaires (tâche planifiée), toutes les demandes expirées sont traitées', async () => {
    tx.reservation.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await expect(releaseExpiredHolds(tx, NOW)).resolves.toBe(2);
    expect(tx.reservation.findMany).toHaveBeenCalledWith({ where: { status: 'REQUESTED', holdUntil: { lte: NOW } }, select: { id: true } });
  });
});

describe('idempotence et collisions (RM-16)', () => {
  it('même clé, même demande : renvoie la demande déjà enregistrée sans rien recréer', async () => {
    prismaMock.reservation.findUnique.mockResolvedValue(stored());
    const { reservation, created } = await createReservation(input(), NOW);
    expect(created).toBe(false);
    expect(reservation.reference).toBe('LOC-7K3M9QXP');
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('même clé mais autres dates, autre numéro ou autre robe : 409, jamais une demande fantôme', async () => {
    prismaMock.reservation.findUnique.mockResolvedValue(stored());
    await expect(createReservation(input({ pickupDay: '2026-12-22' }), NOW)).rejects.toMatchObject({ status: 409 });
    await expect(createReservation(input({ phone: '05 00 00 00 00' }), NOW)).rejects.toMatchObject({ status: 409 });
    await expect(createReservation(input({ items: [{ variantId: 'var_9' }] }), NOW)).rejects.toMatchObject({ status: 409 });
    await expect(createReservation(input({ slots: 2 }), NOW)).rejects.toMatchObject({ status: 409 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('deux envois simultanés : la base refuse le second, on renvoie la demande du premier', async () => {
    prismaMock.reservation.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(stored());
    prismaMock.$transaction.mockRejectedValueOnce({ code: 'P2002', meta: { target: ['idempotencyKey'] } });
    const { created, reservation } = await createReservation(input(), NOW);
    expect(created).toBe(false);
    expect(reservation.reference).toBe('LOC-7K3M9QXP');
  });

  it('référence déjà prise (très rare) : nouvelle tentative avec une autre référence', async () => {
    prismaMock.$transaction.mockRejectedValueOnce({ code: 'P2002', meta: { target: ['reference'] } });
    await expect(createReservation(input(), NOW)).resolves.toMatchObject({ created: true });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(2);
  });

  it('abandonne après trois collisions', async () => {
    prismaMock.$transaction.mockRejectedValue({ code: 'P2002', meta: { target: ['reference'] } });
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ code: 'P2002' });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(3);
  });

  it('contrainte d’exclusion de la base (course entre deux demandes) : 409, pas une erreur 500', async () => {
    prismaMock.$transaction.mockRejectedValueOnce(Object.assign(new Error('conflicting key value violates exclusion constraint "occupation_no_overlap"'), { code: 'P2010' }));
    await expect(createReservation(input(), NOW)).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });

  it('toute autre erreur remonte telle quelle', async () => {
    prismaMock.$transaction.mockRejectedValueOnce(new Error('connexion perdue'));
    await expect(createReservation(input(), NOW)).rejects.toThrow('connexion perdue');
  });

  it('reconnaît la violation d’exclusion sous ses différentes formes', () => {
    expect(isExclusionViolation({ code: '23P01' })).toBe(true);
    expect(isExclusionViolation({ code: 'P2010', meta: { code: '23P01' } })).toBe(true);
    expect(isExclusionViolation(new Error('violates exclusion constraint'))).toBe(true);
    expect(isExclusionViolation(new Error('autre'))).toBe(false);
    expect(isExclusionViolation({ code: 'P2002' })).toBe(false);
    expect(isExclusionViolation(null)).toBe(false);
  });
});

describe('devis (RM-02)', () => {
  const quoteInput = (overrides: Record<string, unknown> = {}) => quoteInputSchema.parse({ items: [{ variantId: 'var_1' }], pickupDay: '2026-12-20', pickupTime: '10:00', slots: 2, ...overrides });

  it('calcule le récapitulatif depuis la base, sans rien enregistrer ni bloquer', async () => {
    const quote = await quoteReservation(quoteInput(), NOW);
    expect(quote).toMatchObject({
      pickupAt: at('12-20T10:00').toISOString(),
      returnAt: at('12-22T10:00').toISOString(),
      slots: 2,
      rentalTotal: 40000,
      downPayment: 20000,
      downPaymentPercent: 50,
      balance: 20000,
      depositTotal: 40000,
      holdHours: 48,
      cancelRefundPercent: 25,
      latePenaltyPercent: 10,
    });
    expect(quote.lines).toEqual([{ variantId: 'var_1', name: 'Robe Aurore', reference: 'R001', size: '38', rentalAmount: 40000, depositAmount: 40000 }]);
    expect(tx.reservation.create).not.toHaveBeenCalled();
    expect(tx.occupation.updateMany).not.toHaveBeenCalled();
    expect(tx.reservation.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('refuse les mêmes dates que la création : prises, trop proches', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), reservationItem: null }]);
    await expect(quoteReservation(quoteInput(), NOW)).rejects.toMatchObject({ status: 409 });
    tx.occupation.findMany.mockResolvedValue([]);
    await expect(quoteReservation(quoteInput({ pickupDay: '2026-12-02' }), NOW)).rejects.toMatchObject({ status: 422 });
  });

  it('ignore une demande expirée sans la modifier', async () => {
    tx.occupation.findMany.mockResolvedValue([{ variantId: 'var_1', startsAt: at('12-20T10:00'), blockedUntil: at('12-22T10:00'), reservationItem: { reservation: { status: 'REQUESTED', holdUntil: at('11-29T09:00') } } }]);
    await expect(quoteReservation(quoteInput(), NOW)).resolves.toMatchObject({ rentalTotal: 40000 });
    expect(tx.reservation.updateMany).not.toHaveBeenCalled();
  });
});

describe('page de confirmation', () => {
  it('référence mal formée : null, sans interroger la base', async () => {
    await expect(getReservationConfirmation('CMD-7K3M9QXP')).resolves.toBeNull();
    await expect(getReservationConfirmation('')).resolves.toBeNull();
    expect(prismaMock.reservation.findUnique).not.toHaveBeenCalled();
  });

  it('référence inconnue : null', async () => {
    prismaMock.reservation.findUnique.mockResolvedValue(null);
    await expect(getReservationConfirmation('LOC-7K3M9QXP')).resolves.toBeNull();
  });

  it('référence connue : le récapitulatif, avec l’état de la demande', async () => {
    prismaMock.reservation.findUnique.mockResolvedValue(stored({ status: 'EXPIRED' }));
    tx.storeSettings.findUnique.mockResolvedValue(SETTINGS);
    const reservation = await getReservationConfirmation('LOC-7K3M9QXP');
    expect(reservation).toMatchObject({ reference: 'LOC-7K3M9QXP', status: 'EXPIRED', slots: 1, depositTotal: 40000, holdUntil: at('12-02T09:00').toISOString() });
  });
});

describe('adresse de livraison et leurre', () => {
  it('quartier et adresse s’enregistrent dans un seul champ et se séparent à la lecture', () => {
    const stored = joinDeliveryAddress('Commerce', 'Rue du marché\nprès de la pharmacie');
    expect(splitDeliveryAddress(stored)).toEqual({ neighborhood: 'Commerce', address: 'Rue du marché\nprès de la pharmacie' });
    expect(splitDeliveryAddress('Commerce')).toEqual({ neighborhood: 'Commerce', address: '' });
  });

  it('la réponse destinée aux robots a la forme d’un succès mais ne contient rien d’exploitable', () => {
    const decoy = decoyReservation(NOW);
    expect(decoy.reference).toMatch(RESERVATION_REFERENCE_PATTERN);
    expect(decoy.whatsappUrl).toBeNull();
    expect(decoy.lines).toEqual([]);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
