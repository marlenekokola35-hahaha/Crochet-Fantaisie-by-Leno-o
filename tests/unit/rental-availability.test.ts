import { describe, expect, it } from 'vitest';
import { checkBooking, dayState, earliestPickupDay, firstBookableInstant, isHoldExpired, liveOccupations, maxSlotsFrom, occupationFor, overlaps, startOfDay, type Occupation } from '@/lib/rental/availability';
import { DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);
const BUFFER = DEFAULT_RENTAL_SETTINGS.bufferHours;
// Exemple du cahier (RM-49) : robe louée du 27 au 28 novembre à 10 h (24 h), retour le 28, battement jusqu'au 29 à 10 h.
const rented = occupationFor(at('11-27T10:00'), at('11-28T10:00'), BUFFER);
const EARLIEST = at('11-01T00:00');

describe('occupation et chevauchement (RM-09, RM-10)', () => {
  it('une location occupe la robe du retrait jusqu’au retour + battement', () => {
    expect(rented.startsAt).toEqual(at('11-27T10:00'));
    expect(rented.endsAt).toEqual(at('11-29T10:00'));
  });

  it('intervalles semi-ouverts : finir à 29 h et commencer à 29 h n’est pas un conflit', () => {
    const next = occupationFor(at('11-29T10:00'), at('11-30T10:00'), BUFFER);
    expect(overlaps(rented, next)).toBe(false);
    expect(overlaps(rented, occupationFor(at('11-29T09:59'), at('11-30T09:59'), BUFFER))).toBe(true);
  });

  it('un retour avant le retrait est refusé', () => {
    expect(() => occupationFor(at('11-28T10:00'), at('11-27T10:00'), BUFFER)).toThrow();
  });
});

describe('remise en disponibilité (RM-49)', () => {
  it('louée du 27 au 28 : le 27 et le 28 sont occupés, le 29 est de nouveau libre', () => {
    expect(dayState(at('11-27T00:00'), [rented], EARLIEST, BUFFER)).toBe('OCCUPIED');
    expect(dayState(at('11-28T00:00'), [rented], EARLIEST, BUFFER)).toBe('OCCUPIED');
    expect(dayState(at('11-29T00:00'), [rented], EARLIEST, BUFFER)).toBe('FREE');
  });

  it('la veille aussi est désactivée : 24 h de location + 24 h de battement ne tiennent pas avant le retrait du 27 à 10 h', () => {
    expect(dayState(at('11-25T00:00'), [rented], EARLIEST, BUFFER)).toBe('FREE'); // retrait le 25 à 10 h, retour le 26, battement jusqu'au 27 à 10 h
    expect(dayState(at('11-26T00:00'), [rented], EARLIEST, BUFFER)).toBe('OCCUPIED');
  });

  it('le 29, le premier retrait possible est à l’heure de fin du battement (10 h)', () => {
    expect(firstBookableInstant(at('11-29T00:00'), [rented], BUFFER)).toEqual(at('11-29T10:00'));
  });

  it('un retrait le 29 à 10 h est accepté, à 9 h il est refusé par le serveur', () => {
    const base = { bufferHours: BUFFER, occupations: [rented], now: at('11-01T08:00'), earliestDay: EARLIEST };
    expect(checkBooking({ ...base, pickupAt: at('11-29T10:00'), returnAt: at('11-30T10:00') })).toEqual({ ok: true });
    expect(checkBooking({ ...base, pickupAt: at('11-29T09:00'), returnAt: at('11-30T09:00') })).toEqual({ ok: false, reason: 'CONFLICT' });
  });
});

describe('réservations planifiées sur une même robe (RM-50)', () => {
  const booked = occupationFor(at('12-01T10:00'), at('12-02T10:00'), BUFFER); // prise à partir du 1er décembre à 10 h
  const base = { bufferHours: BUFFER, occupations: [rented, booked], now: at('11-01T08:00'), earliestDay: EARLIEST };

  it('24 h le 29 novembre tiennent (retour le 30, battement jusqu’au 1er) ; 48 h ne tiennent pas', () => {
    expect(checkBooking({ ...base, pickupAt: at('11-29T10:00'), returnAt: at('11-30T10:00') })).toEqual({ ok: true });
    expect(checkBooking({ ...base, pickupAt: at('11-29T10:00'), returnAt: at('12-01T10:00') })).toEqual({ ok: false, reason: 'CONFLICT' });
  });

  it('le calendrier désactive le 30 : il ne laisse pas le battement avant la réservation suivante', () => {
    expect(dayState(at('11-29T00:00'), [rented, booked], EARLIEST, BUFFER)).toBe('FREE');
    expect(dayState(at('11-30T00:00'), [rented, booked], EARLIEST, BUFFER)).toBe('OCCUPIED');
  });

  it('nombre maximal de tranches de 24 h à partir du 29 à 10 h : 1', () => {
    expect(maxSlotsFrom(at('11-29T10:00'), [rented, booked], BUFFER, at('11-01T08:00'))).toBe(1);
    expect(maxSlotsFrom(at('11-27T10:00'), [rented, booked], BUFFER, at('11-01T08:00'))).toBe(0);
  });
});

describe('délai minimum (RM-12)', () => {
  const now = at('11-20T08:00');
  it('robe disponible : 7 jours ; robe à confectionner : 30 jours', () => {
    expect(earliestPickupDay(now, DEFAULT_RENTAL_SETTINGS, 'AVAILABLE')).toEqual(at('11-27T00:00'));
    expect(earliestPickupDay(now, DEFAULT_RENTAL_SETTINGS, 'MADE_TO_MEASURE')).toEqual(at('12-20T00:00'));
  });

  it('un jour trop proche n’est pas sélectionnable ; une demande trop proche est refusée', () => {
    const earliest = earliestPickupDay(now, DEFAULT_RENTAL_SETTINGS, 'AVAILABLE');
    expect(dayState(at('11-26T00:00'), [], earliest, BUFFER)).toBe('TOO_SOON');
    expect(dayState(at('11-27T00:00'), [], earliest, BUFFER)).toBe('FREE');
    expect(checkBooking({ pickupAt: at('11-26T10:00'), returnAt: at('11-27T10:00'), bufferHours: BUFFER, occupations: [], now, earliestDay: earliest })).toEqual({ ok: false, reason: 'TOO_SOON' });
  });
});

describe('demande non confirmée (RM-13)', () => {
  const hold: Occupation = { ...rented, holdUntil: at('11-25T10:00') };

  it('elle bloque la robe jusqu’à la fin du délai, puis libère les dates sans attendre la tâche planifiée', () => {
    expect(isHoldExpired(hold, at('11-25T09:59'))).toBe(false);
    expect(isHoldExpired(hold, at('11-25T10:00'))).toBe(true);
    expect(liveOccupations([hold], at('11-25T09:00'))).toHaveLength(1);
    expect(liveOccupations([hold], at('11-26T09:00'))).toHaveLength(0);
  });

  it('une réservation confirmée ou un blocage (sans délai) ne s’éteint jamais', () => {
    expect(isHoldExpired(rented, at('12-31T00:00'))).toBe(false);
  });
});

describe('jours', () => {
  it('startOfDay : minuit UTC (Bouaké est à UTC+0 toute l’année)', () => {
    expect(startOfDay(at('11-27T23:59'))).toEqual(at('11-27T00:00'));
  });
});
