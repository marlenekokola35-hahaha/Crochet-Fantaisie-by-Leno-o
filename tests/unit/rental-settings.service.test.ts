import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock('@/server/db', () => ({
  get prisma() {
    return holder.prisma;
  },
}));
vi.mock('@/server/logger', () => ({ logInfo: vi.fn(), logWarn: vi.fn(), logError: vi.fn() }));

const { getRentalSettings, updateRentalSettings } = await import('@/server/services/rental-settings.service');

/** Base simulée : une ligne de réglages (ou aucune) et un compte administrateur « adm_1 ». */
function makeDb(row: Record<string, unknown> | null) {
  const findUnique = vi.fn(async () => row);
  const update = vi.fn(async () => ({}));
  const create = vi.fn(async () => ({}));
  const tx = { storeSettings: { findUnique, update }, adminAuditLog: { create }, adminUser: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (where.id === 'adm_1' ? { id: 'adm_1' } : null)) } };
  holder.prisma = { storeSettings: { findUnique }, $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
  return { findUnique, update, create };
}

beforeEach(() => vi.clearAllMocks());

describe('lecture des réglages de la location', () => {
  it('renvoie les valeurs enregistrées', async () => {
    makeDb({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 72 });
    expect(await getRentalSettings()).toEqual({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 72 });
  });

  it('renvoie les valeurs par défaut du moteur tant que la ligne de réglages n’existe pas', async () => {
    makeDb(null);
    expect(await getRentalSettings()).toEqual(RENTAL_SETTINGS_DEFAULTS);
  });
});

describe('enregistrement des réglages de la location', () => {
  it('n’écrit que ce qui change et journalise l’avant / après avec l’identité de la propriétaire', async () => {
    const { update, create } = makeDb({ ...RENTAL_SETTINGS_DEFAULTS });
    const result = await updateRentalSettings({ ...RENTAL_SETTINGS_DEFAULTS, downPaymentPercent: 30, holdHours: 72 }, { id: 'adm_1', role: 'OWNER' });
    expect(result).toEqual({ changed: 2 });
    expect(update).toHaveBeenCalledWith({ where: { id: 'singleton' }, data: { downPaymentPercent: 30, holdHours: 72 } });
    expect(create).toHaveBeenCalledWith({
      data: {
        action: 'settings.rental',
        adminUserId: 'adm_1',
        details: { changes: [{ key: 'downPaymentPercent', from: 50, to: 30 }, { key: 'holdHours', from: 48, to: 72 }] },
      },
    });
  });

  it('sans changement : aucune écriture, aucune ligne de journal', async () => {
    const { update, create } = makeDb({ ...RENTAL_SETTINGS_DEFAULTS });
    expect(await updateRentalSettings({ ...RENTAL_SETTINGS_DEFAULTS }, { id: 'adm_1' })).toEqual({ changed: 0 });
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('refuse (503) quand la ligne de réglages n’existe pas encore, sans rien écrire', async () => {
    const { update } = makeDb(null);
    await expect(updateRentalSettings({ ...RENTAL_SETTINGS_DEFAULTS }, { id: 'adm_1' })).rejects.toMatchObject({ status: 503 });
    expect(update).not.toHaveBeenCalled();
  });

  it('refuse (403) une employée : les règles de prix sont réservées à la propriétaire', async () => {
    const { update } = makeDb({ ...RENTAL_SETTINGS_DEFAULTS });
    await expect(updateRentalSettings({ ...RENTAL_SETTINGS_DEFAULTS, holdHours: 72 }, { id: 'adm_1', role: 'STAFF' })).rejects.toMatchObject({ status: 403 });
    expect(update).not.toHaveBeenCalled();
  });
});
