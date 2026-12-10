import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findUnique, create } = vi.hoisted(() => ({ findUnique: vi.fn(), create: vi.fn() }));
vi.mock('@/server/db', () => ({ prisma: { waitlistEntry: { findUnique, create } } }));

const { addWaitlistEntry, waitlistToCsv } = await import('@/server/services/waitlist.service');

beforeEach(() => vi.clearAllMocks());

describe('addWaitlistEntry', () => {
  it('nouveau numéro : enregistré avec la date de consentement', async () => {
    findUnique.mockResolvedValue(null);
    const now = new Date('2026-12-01T10:00:00Z');
    expect(await addWaitlistEntry({ firstName: 'Awa', phoneE164: '+2250707070707' }, now)).toEqual({ created: true });
    expect(create).toHaveBeenCalledWith({ data: { firstName: 'Awa', phone: '+2250707070707', consentAt: now } });
  });

  it('numéro déjà inscrit : succès sans doublon', async () => {
    findUnique.mockResolvedValue({ id: 'x' });
    expect(await addWaitlistEntry({ firstName: 'Awa', phoneE164: '+2250707070707' })).toEqual({ created: false });
    expect(create).not.toHaveBeenCalled();
  });

  it('deux envois simultanés : l’unicité de la base n’est pas une erreur pour la cliente', async () => {
    findUnique.mockResolvedValue(null);
    create.mockRejectedValue({ code: 'P2002' });
    expect(await addWaitlistEntry({ firstName: 'Awa', phoneE164: '+2250707070707' })).toEqual({ created: false });
  });
});

describe('waitlistToCsv', () => {
  it('BOM UTF-8, séparateur « ; », et neutralisation des formules', () => {
    const csv = waitlistToCsv([{ id: '1', firstName: '=CMD()', phone: '+2250707070707', createdAt: new Date('2026-12-01T10:00:00Z'), notifiedAt: null }]);
    expect(csv.startsWith('\uFEFF"Prénom";"Téléphone"')).toBe(true);
    expect(csv.includes('"\'=CMD()"')).toBe(true);
    expect(csv.includes('"2026-12-01"')).toBe(true);
  });
});
