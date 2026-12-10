import { describe, expect, it } from 'vitest';
import { MAX_RENTAL_SLOTS, MAX_RESERVATION_LINES, RESERVATION_REFERENCE_PATTERN, RESERVATION_STATUSES } from '@/lib/constants/reservation';
import { quoteInputSchema, reservationInputSchema } from '@/lib/validation/reservation.schema';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const valid = (overrides: Record<string, unknown> = {}) => ({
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
  address: 'Rue du marché, près de la pharmacie',
  termsAccepted: true,
  infoConfirmed: true,
  ...overrides,
});

const errorsOf = (input: unknown): Record<string, string[] | undefined> => {
  const result = reservationInputSchema.safeParse(input);
  if (result.success) throw new Error('Une erreur de validation était attendue.');
  return result.error.flatten().fieldErrors;
};

describe('demande de réservation : schéma (CDC §8.3, RM-20)', () => {
  it('accepte une demande complète et normalise le téléphone', () => {
    const parsed = reservationInputSchema.parse(valid());
    expect(parsed.phoneE164).toBe('+2250700000000');
    expect(parsed.mode).toBe('EVENT');
    expect(parsed.items).toEqual([{ variantId: 'var_1' }]);
  });

  it('les champs facultatifs vides deviennent « absent »', () => {
    const parsed = reservationInputSchema.parse(valid({ email: '', occasion: '', customerNote: '   ' }));
    expect(parsed.email).toBeUndefined();
    expect(parsed.occasion).toBeUndefined();
    expect(parsed.customerNote).toBeUndefined();
  });

  it('refuse un prix, un total ou une date de retour envoyés par le navigateur : ils sont ignorés (RM-02)', () => {
    const parsed = reservationInputSchema.parse(valid({ rentalTotal: 1, price24h: 1, returnAt: '2020-01-01T00:00:00Z', depositTotal: 0 }));
    expect(parsed).not.toHaveProperty('rentalTotal');
    expect(parsed).not.toHaveProperty('price24h');
    expect(parsed).not.toHaveProperty('returnAt');
    expect(parsed).not.toHaveProperty('depositTotal');
  });

  it('exige les deux cases cochées', () => {
    expect(errorsOf(valid({ termsAccepted: false }))['termsAccepted']).toBeDefined();
    expect(errorsOf(valid({ infoConfirmed: false }))['infoConfirmed']).toBeDefined();
    expect(errorsOf(valid({ termsAccepted: undefined }))['termsAccepted']).toBeDefined();
  });

  it('exige quartier, adresse, nom et téléphone', () => {
    const errors = errorsOf(valid({ neighborhood: '', address: '', fullName: '', phone: '' }));
    for (const field of ['neighborhood', 'address', 'fullName', 'phone']) expect(errors[field]).toBeDefined();
  });

  it('remonte toutes les erreurs en une fois, téléphone invalide compris', () => {
    const errors = errorsOf(valid({ phone: '123', fullName: '', termsAccepted: false }));
    expect(errors['phone']).toBeDefined();
    expect(errors['fullName']).toBeDefined();
    expect(errors['termsAccepted']).toBeDefined();
  });

  it('refuse une date inexistante, une heure invalide et une durée hors limites', () => {
    expect(errorsOf(valid({ pickupDay: '2026-02-30' }))['pickupDay']).toBeDefined();
    expect(errorsOf(valid({ pickupTime: '25:00' }))['pickupTime']).toBeDefined();
    expect(errorsOf(valid({ slots: 0 }))['slots']).toBeDefined();
    expect(errorsOf(valid({ slots: MAX_RENTAL_SLOTS + 1 }))['slots']).toBeDefined();
    expect(errorsOf(valid({ slots: 1.5 }))['slots']).toBeDefined();
  });

  it('refuse une clé de demande invalide', () => {
    expect(errorsOf(valid({ idempotencyKey: 'pas-un-uuid' }))['idempotencyKey']).toBeDefined();
  });

  it('une robe au moins, cinq au plus, jamais deux fois la même (P-08)', () => {
    expect(errorsOf(valid({ items: [] }))['items']).toBeDefined();
    const many = Array.from({ length: MAX_RESERVATION_LINES + 1 }, (_, index) => ({ variantId: `v${index}` }));
    expect(errorsOf(valid({ items: many }))['items']).toBeDefined();
    expect(errorsOf(valid({ items: [{ variantId: 'a' }, { variantId: 'a' }] }))['items']).toBeDefined();
    expect(reservationInputSchema.safeParse(valid({ items: [{ variantId: 'a' }, { variantId: 'b' }] })).success).toBe(true);
  });

  it('seul le mode « événement » est ouvert en ligne (photographes : étape 8)', () => {
    expect(errorsOf(valid({ mode: 'PHOTO_SHOOT' }))['mode']).toBeDefined();
  });

  it('refuse les caractères de contrôle', () => {
    expect(errorsOf(valid({ fullName: 'Awa\u0000Koné' }))['fullName']).toBeDefined();
  });
});

describe('devis : schéma', () => {
  it('ne demande ni coordonnées ni cases à cocher', () => {
    const parsed = quoteInputSchema.parse({ items: [{ variantId: 'var_1' }], pickupDay: '2026-12-20', pickupTime: '10:00', slots: 2 });
    expect(parsed.slots).toBe(2);
    expect(parsed.mode).toBe('EVENT');
  });

  it('refuse le même exemplaire deux fois', () => {
    expect(quoteInputSchema.safeParse({ items: [{ variantId: 'a' }, { variantId: 'a' }], pickupDay: '2026-12-20', pickupTime: '10:00', slots: 1 }).success).toBe(false);
  });
});

describe('référence de réservation', () => {
  it('respecte LOC- + 8 caractères de l’alphabet de Crockford', () => {
    expect(RESERVATION_REFERENCE_PATTERN.test('LOC-7K3M9QXP')).toBe(true);
    for (const bad of ['', 'LOC-', 'LOC-7K3M9QX', 'LOC-7K3M9QXPA', 'loc-7K3M9QXP', 'LOC-7K3M9QXI', 'LOC-7K3M9QXO', 'CMD-7K3M9QXP']) expect(RESERVATION_REFERENCE_PATTERN.test(bad)).toBe(false);
  });

  it('les statuts du site sont ceux de l’enum Prisma (CDC §3.5)', async () => {
    const { readFileSync } = await import('node:fs');
    const schema = readFileSync('prisma/schema.prisma', 'utf8');
    const block = /enum ReservationStatus \{([^}]*)\}/.exec(schema)?.[1] ?? '';
    const names = block
      .split('\n')
      .map((line) => line.replace(/\/\/.*/, '').trim())
      .filter(Boolean);
    expect([...names].sort()).toEqual([...RESERVATION_STATUSES].sort());
  });
});

describe('demande de réservation : commune, nom complet et position GPS (maj 9)', () => {
  it('exige la commune (deux niveaux : commune puis quartier)', () => {
    expect(errorsOf(valid({ commune: '' }))['commune']).toBeDefined();
    expect(errorsOf(valid({ commune: 'B' }))['commune']).toBeDefined();
    expect(reservationInputSchema.parse(valid({ commune: '  Bouaké ' })).commune).toBe('Bouaké');
  });

  it('exige un nom ET un prénom (un seul champ, au moins deux mots)', () => {
    expect(errorsOf(valid({ fullName: 'Awa' }))['fullName']).toBeDefined();
    expect(errorsOf(valid({ fullName: 'A B' }))['fullName']).toBeDefined();
    expect(errorsOf(valid({ fullName: 'Awa 123' }))['fullName']).toBeDefined();
  });

  it('normalise les espaces du nom complet', () => {
    expect(reservationInputSchema.parse(valid({ fullName: '  Awa    Koné ' })).fullName).toBe('Awa Koné');
  });

  it('la position GPS est FACULTATIVE : absente ou nulle, la demande passe', () => {
    expect(reservationInputSchema.parse(valid()).deliveryPosition).toBeNull();
    expect(reservationInputSchema.parse(valid({ deliveryLatitude: null, deliveryLongitude: null })).deliveryPosition).toBeNull();
  });

  it('une position valide est acceptée et arrondie à six décimales', () => {
    const parsed = reservationInputSchema.parse(valid({ deliveryLatitude: 7.6900004, deliveryLongitude: -5.03 }));
    expect(parsed.deliveryPosition).toEqual({ latitude: 7.69, longitude: -5.03 });
  });

  it('refuse une position incomplète', () => {
    expect(errorsOf(valid({ deliveryLatitude: 7.69 }))['deliveryLatitude']).toBeDefined();
    expect(errorsOf(valid({ deliveryLongitude: -5.03 }))['deliveryLatitude']).toBeDefined();
  });

  it('refuse une position hors des bornes', () => {
    expect(errorsOf(valid({ deliveryLatitude: 91, deliveryLongitude: 0 }))['deliveryLatitude']).toBeDefined();
    expect(errorsOf(valid({ deliveryLatitude: 0, deliveryLongitude: 181 }))['deliveryLatitude']).toBeDefined();
  });

  it('refuse des coordonnées qui ne sont pas des nombres', () => {
    expect(errorsOf(valid({ deliveryLatitude: '7.69', deliveryLongitude: '-5.03' }))['deliveryLatitude']).toBeDefined();
  });
});
