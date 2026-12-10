import { describe, expect, it } from 'vitest';

import {
  DELIVERY_POSITION_MESSAGES,
  formatPositionForDisplay,
  geolocationErrorMessage,
  isValidLatitude,
  isValidLongitude,
  mapsUrl,
  parseDeliveryPosition,
} from '@/lib/rental/delivery-position';

describe('parseDeliveryPosition', () => {
  it('accepte une paire valide et l\'arrondit à six décimales', () => {
    const result = parseDeliveryPosition(7.690000123, -5.0300004);
    expect(result).toEqual({ ok: true, position: { latitude: 7.69, longitude: -5.03 } });
  });

  it('accepte les chaînes d\'un formulaire, virgule décimale comprise', () => {
    const result = parseDeliveryPosition(' 7,6901 ', '-5.0302');
    expect(result).toEqual({ ok: true, position: { latitude: 7.6901, longitude: -5.0302 } });
  });

  it('accepte les bornes exactes', () => {
    expect(parseDeliveryPosition(90, 180)).toEqual({ ok: true, position: { latitude: 90, longitude: 180 } });
    expect(parseDeliveryPosition(-90, -180)).toEqual({ ok: true, position: { latitude: -90, longitude: -180 } });
  });

  it('renvoie « absente » quand les deux valeurs manquent', () => {
    expect(parseDeliveryPosition(null, null)).toEqual({ ok: true, position: null });
    expect(parseDeliveryPosition(undefined, undefined)).toEqual({ ok: true, position: null });
    expect(parseDeliveryPosition('', '  ')).toEqual({ ok: true, position: null });
  });

  it('refuse une paire incomplète', () => {
    expect(parseDeliveryPosition(7.69, null)).toEqual({ ok: false, reason: 'incomplete' });
    expect(parseDeliveryPosition(undefined, -5.03)).toEqual({ ok: false, reason: 'incomplete' });
    expect(parseDeliveryPosition('7.69', '')).toEqual({ ok: false, reason: 'incomplete' });
  });

  it('refuse ce qui n\'est pas un nombre', () => {
    expect(parseDeliveryPosition('abc', 1)).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseDeliveryPosition(NaN, 1)).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseDeliveryPosition(Infinity, 1)).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseDeliveryPosition('0x10', '1')).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseDeliveryPosition('1e3', '1')).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseDeliveryPosition({}, 1)).toEqual({ ok: false, reason: 'not_a_number' });
  });

  it('refuse les coordonnées hors bornes', () => {
    expect(parseDeliveryPosition(90.0001, 0)).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseDeliveryPosition(-91, 0)).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseDeliveryPosition(0, 180.5)).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseDeliveryPosition(0, -181)).toEqual({ ok: false, reason: 'out_of_range' });
  });

  it('ne produit jamais -0', () => {
    const result = parseDeliveryPosition(-0.0000001, 0);
    expect(result.ok).toBe(true);
    if (result.ok && result.position) {
      expect(Object.is(result.position.latitude, -0)).toBe(false);
      expect(result.position.latitude).toBe(0);
    }
  });
});

describe('isValidLatitude / isValidLongitude', () => {
  it('contrôlent le type et les bornes', () => {
    expect(isValidLatitude(7.69)).toBe(true);
    expect(isValidLatitude('7.69')).toBe(false);
    expect(isValidLatitude(91)).toBe(false);
    expect(isValidLongitude(-5.03)).toBe(true);
    expect(isValidLongitude(181)).toBe(false);
    expect(isValidLongitude(NaN)).toBe(false);
  });
});

describe('affichage', () => {
  it('formate avec quatre décimales', () => {
    expect(formatPositionForDisplay({ latitude: 7.69, longitude: -5.03 })).toBe('7.6900, -5.0300');
  });

  it('n\'affiche pas « -0.0000 »', () => {
    expect(formatPositionForDisplay({ latitude: -0.00001, longitude: 0 })).toBe('0.0000, 0.0000');
  });

  it('construit le lien carte', () => {
    expect(mapsUrl({ latitude: 7.69, longitude: -5.03 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=7.69,-5.03',
    );
  });
});

describe('messages', () => {
  it('distingue les trois codes d\'erreur de géolocalisation', () => {
    const blocked = geolocationErrorMessage(1);
    const missing = geolocationErrorMessage(2);
    const slow = geolocationErrorMessage(3);
    expect(blocked).toContain('bloquée');
    expect(missing).toContain('introuvable');
    expect(slow).toContain('trop de temps');
    expect(new Set([blocked, missing, slow]).size).toBe(3);
  });

  it('a un message par défaut et un message pour chaque motif de refus', () => {
    expect(geolocationErrorMessage(undefined)).toContain('Impossible');
    for (const key of ['missing', 'incomplete', 'not_a_number', 'out_of_range'] as const) {
      expect(DELIVERY_POSITION_MESSAGES[key].length).toBeGreaterThan(10);
    }
  });
});
