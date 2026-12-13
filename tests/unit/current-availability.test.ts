import { describe, expect, it } from 'vitest';
import { countdownTo, dressAvailability, freeAtForSize } from '@/lib/rental/current-availability';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-12T10:00:00Z');
const occ = (from: string, to: string, holdUntil: string | null = null) => ({ startsAt: at(from), endsAt: at(to), holdUntil: holdUntil ? at(holdUntil) : null });

describe('disponibilité d’une robe maintenant (v0.21)', () => {
  it('libre maintenant si aucune occupation ne couvre l’instant (passée ou à venir)', () => {
    expect(freeAtForSize([], now)).toBeNull();
    expect(freeAtForSize([occ('2026-12-01T00:00:00Z', '2026-12-05T00:00:00Z'), occ('2026-12-20T00:00:00Z', '2026-12-22T00:00:00Z')], now)).toBeNull();
  });

  it('occupée : l’instant de remise en disponibilité est la fin de l’occupation en cours', () => {
    expect(freeAtForSize([occ('2026-12-11T00:00:00Z', '2026-12-14T12:00:00Z')], now)?.toISOString()).toBe('2026-12-14T12:00:00.000Z');
  });

  it('des occupations qui s’enchaînent ou se chevauchent comptent comme un seul bloc ; un trou libre met fin au bloc', () => {
    const chained = [occ('2026-12-11T00:00:00Z', '2026-12-14T00:00:00Z'), occ('2026-12-14T00:00:00Z', '2026-12-16T00:00:00Z'), occ('2026-12-15T00:00:00Z', '2026-12-17T06:00:00Z')];
    expect(freeAtForSize(chained, now)?.toISOString()).toBe('2026-12-17T06:00:00.000Z');
    const gap = [occ('2026-12-11T00:00:00Z', '2026-12-14T00:00:00Z'), occ('2026-12-15T00:00:00Z', '2026-12-17T00:00:00Z')];
    expect(freeAtForSize(gap, now)?.toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });

  it('une demande non confirmée dont l’option est expirée ne bloque plus', () => {
    expect(freeAtForSize([occ('2026-12-11T00:00:00Z', '2026-12-14T00:00:00Z', '2026-12-12T09:00:00Z')], now)).toBeNull();
  });

  it('la robe est « réservée » seulement si TOUTES les tailles le sont ; la date est la première remise en disponibilité', () => {
    const taken8 = [occ('2026-12-11T00:00:00Z', '2026-12-15T00:00:00Z')];
    const taken10 = [occ('2026-12-10T00:00:00Z', '2026-12-13T00:00:00Z')];
    expect(dressAvailability([taken8, []], now)).toEqual({ reserved: false, availableAtIso: null });
    expect(dressAvailability([taken8, taken10], now)).toEqual({ reserved: true, availableAtIso: '2026-12-13T00:00:00.000Z' });
    expect(dressAvailability([], now).reserved).toBe(false);
  });

  it('décompte : jours, heures, minutes, secondes ; zéro une fois la date passée', () => {
    expect(countdownTo(at('2026-12-14T12:34:56Z'), at('2026-12-12T10:00:00Z'))).toEqual({ days: 2, hours: 2, minutes: 34, seconds: 56, done: false });
    expect(countdownTo(at('2026-12-12T10:00:00Z'), at('2026-12-12T10:00:01Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
  });
});
