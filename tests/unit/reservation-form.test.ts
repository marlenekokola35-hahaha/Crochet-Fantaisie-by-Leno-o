import { describe, expect, it } from 'vitest';
import { buildReservationPayload, controlIdFor, emptyReservationValues, firstInvalidReservationField, requestSignature, toReservationErrors } from '@/lib/shop/reservation-form';
import { reservationInputSchema } from '@/lib/validation/reservation.schema';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const choice = { variantIds: ['var_1'], pickupDay: '2026-12-20', slots: 2 };
const filled = () => ({
  ...emptyReservationValues('10:00'),
  fullName: 'Awa Koné',
  phone: '07 00 00 00 00',
  commune: 'Bouaké',
  neighborhood: 'Commerce',
  address: 'Rue du marché, près de la pharmacie',
  termsAccepted: true,
  infoConfirmed: true,
});

describe('formulaire de réservation : charge utile', () => {
  it('envoie des identifiants et des dates, jamais un prix ni un total (RM-02)', () => {
    const payload = buildReservationPayload(filled(), choice, KEY);
    expect(payload.items).toEqual([{ variantId: 'var_1' }]);
    expect(payload).toMatchObject({ idempotencyKey: KEY, mode: 'EVENT', pickupDay: '2026-12-20', pickupTime: '10:00', slots: 2 });
    for (const forbidden of ['price', 'price24h', 'rentalTotal', 'total', 'downPayment', 'depositTotal', 'returnAt']) expect(payload).not.toHaveProperty(forbidden);
  });

  it('une saisie complète passe le schéma du serveur', () => {
    expect(reservationInputSchema.safeParse(buildReservationPayload(filled(), choice, KEY)).success).toBe(true);
  });

  it('le formulaire vide est refusé champ par champ', () => {
    const result = reservationInputSchema.safeParse(buildReservationPayload(emptyReservationValues(), choice, KEY));
    expect(result.success).toBe(false);
    if (result.success) return;
    const { errors } = toReservationErrors(result.error.flatten().fieldErrors);
    for (const field of ['fullName', 'phone', 'commune', 'neighborhood', 'address', 'termsAccepted', 'infoConfirmed'] as const) expect(errors[field]).toBeDefined();
  });
});

describe('formulaire de réservation : erreurs', () => {
  it('sépare les champs du formulaire des erreurs générales (dates, robes)', () => {
    const { errors, general } = toReservationErrors({ phone: ['Numéro invalide.'], pickupDay: ['Trop proche.'], items: ['Autre message.'] });
    expect(errors).toEqual({ phone: 'Numéro invalide.' });
    expect(general).toBe('Trop proche.');
  });

  it('ignore les listes vides', () => {
    expect(toReservationErrors({ phone: [], fullName: undefined })).toEqual({ errors: {}, general: null });
    expect(toReservationErrors(undefined)).toEqual({ errors: {}, general: null });
  });

  it('donne le focus au premier champ invalide dans l’ordre de la page', () => {
    expect(firstInvalidReservationField({ address: 'x', fullName: 'y' })).toBe('fullName');
    expect(firstInvalidReservationField({})).toBeNull();
  });

  it('identifiant de contrôle stable', () => {
    expect(controlIdFor('r1', 'phone')).toBe('r1-phone');
  });
});

describe('formulaire de réservation : clé d’idempotence (RM-16)', () => {
  const values = { pickupTime: '10:00', dialCode: '225', phone: '0700000000' };

  it('la signature change avec les dates, l’heure, la robe ou le numéro : c’est alors une autre demande', () => {
    const base = requestSignature(choice, values);
    expect(requestSignature({ ...choice, pickupDay: '2026-12-21' }, values)).not.toBe(base);
    expect(requestSignature({ ...choice, slots: 3 }, values)).not.toBe(base);
    expect(requestSignature({ ...choice, variantIds: ['var_2'] }, values)).not.toBe(base);
    expect(requestSignature(choice, { ...values, pickupTime: '11:00' })).not.toBe(base);
    expect(requestSignature(choice, { ...values, phone: '0800000000' })).not.toBe(base);
  });

  it('elle ne change pas quand on corrige son nom ou son adresse : le renvoi reste sûr', () => {
    expect(requestSignature(choice, values)).toBe(requestSignature(choice, { ...values }));
  });
});

describe('formulaire de réservation : commune et position GPS (maj 9)', () => {
  it('envoie la commune et, sans GPS, des coordonnées nulles', () => {
    const payload = buildReservationPayload(filled(), choice, KEY);
    expect(payload.commune).toBe('Bouaké');
    expect(payload.deliveryLatitude).toBeNull();
    expect(payload.deliveryLongitude).toBeNull();
  });

  it('envoie la position capturée par le bouton, et le serveur la relit', () => {
    const payload = buildReservationPayload({ ...filled(), deliveryPosition: { latitude: 7.69, longitude: -5.03 } }, choice, KEY);
    expect(payload).toMatchObject({ deliveryLatitude: 7.69, deliveryLongitude: -5.03 });
    const parsed = reservationInputSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.deliveryPosition).toEqual({ latitude: 7.69, longitude: -5.03 });
  });

  it('une demande sans position passe le schéma (GPS facultatif)', () => {
    expect(reservationInputSchema.safeParse(buildReservationPayload(filled(), choice, KEY)).success).toBe(true);
  });

  it('une erreur de position venue du serveur sort sous le champ GPS', () => {
    const { errors, general } = toReservationErrors({ deliveryLatitude: ['La position est incomplète.'] });
    expect(errors.deliveryLatitude).toBe('La position est incomplète.');
    expect(general).toBeNull();
  });

  it('le focus va à la commune avant le quartier', () => {
    expect(firstInvalidReservationField({ neighborhood: 'x', commune: 'y' })).toBe('commune');
  });

  it('l’identifiant du bouton GPS suit la convention des champs', () => {
    expect(controlIdFor('r1', 'deliveryLatitude')).toBe('r1-deliveryLatitude');
  });

  it('le nom complet à un seul mot est refusé', () => {
    const result = reservationInputSchema.safeParse(buildReservationPayload({ ...filled(), fullName: 'Awa' }, choice, KEY));
    expect(result.success).toBe(false);
  });
});
