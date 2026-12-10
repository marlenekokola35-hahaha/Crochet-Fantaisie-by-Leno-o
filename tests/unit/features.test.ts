import { afterEach, describe, expect, it, vi } from 'vitest';

// Interrupteurs lus au chargement du module (variables NEXT_PUBLIC_* figées au build) : on recharge le module à chaque cas.
async function loadFeatures(value: string | undefined) {
  vi.resetModules();
  if (value === undefined) vi.stubEnv('NEXT_PUBLIC_RESERVATION_ENABLED', '');
  else vi.stubEnv('NEXT_PUBLIC_RESERVATION_ENABLED', value);
  return import('@/lib/constants/features');
}

afterEach(() => vi.unstubAllEnvs());

describe('interrupteur de réservation', () => {
  it('est OUVERT par défaut (variable vide ou absente)', async () => {
    expect((await loadFeatures(undefined)).RESERVATION_ENABLED).toBe(true);
  });

  it('reste ouvert avec la valeur 1', async () => {
    expect((await loadFeatures('1')).RESERVATION_ENABLED).toBe(true);
  });

  it('seule la valeur 0 ferme la réservation et remet le teaser', async () => {
    expect((await loadFeatures('0')).RESERVATION_ENABLED).toBe(false);
  });
});
