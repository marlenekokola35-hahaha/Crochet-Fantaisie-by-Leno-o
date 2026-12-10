import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { RENTAL_SETTINGS_DEFAULTS, RENTAL_SETTING_KEYS, diffRentalSettings, pickRentalSettings, type RentalSettingValues } from '@/lib/rental/desk/settings';
import type { RentalSettingsInput } from '@/lib/validation/rental-settings.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { logInfo } from '@/server/logger';
import { assertOwner } from '@/server/services/rental-access';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';

// Réglages de la location (CDC §7.1, §9.2, étape 7) : pourcentages et délais lus par le moteur à chaque demande, annulation, retour et restitution.
// Un enregistrement n'écrit que ce qui change et journalise l'avant / après ; les gestes déjà faits (acompte demandé, blocage posé, contrat émis)
// ne sont PAS recalculés : seuls les calculs faits plus tard (décompte du retour, annulation, nouvelle demande) suivent le nouveau réglage.

const SELECT = Object.fromEntries(RENTAL_SETTING_KEYS.map((key) => [key, true])) as { [K in (typeof RENTAL_SETTING_KEYS)[number]]: true };

/** Les dix réglages en vigueur ; les valeurs par défaut du moteur tant que la ligne de réglages n'existe pas (avant `npm run db:seed`). */
export async function getRentalSettings(): Promise<RentalSettingValues> {
  const row = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: SELECT });
  return row ? pickRentalSettings(row) : { ...RENTAL_SETTINGS_DEFAULTS };
}

export async function updateRentalSettings(input: RentalSettingsInput, admin: unknown): Promise<{ changed: number }> {
  assertOwner(admin);
  const next = pickRentalSettings(input);
  const changed = await prisma.$transaction(async (tx) => {
    const current = await tx.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: SELECT });
    if (!current) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Les réglages de la boutique ne sont pas encore créés (lance `npm run db:seed`).');
    const changes = diffRentalSettings(pickRentalSettings(current), next);
    if (changes.length === 0) return 0;
    await tx.storeSettings.update({ where: { id: STORE_SETTINGS_ID }, data: Object.fromEntries(changes.map((change) => [change.key, change.to])) });
    await recordAudit(tx, 'settings.rental', await resolveActor(tx, admin), { changes: changes.map((change) => ({ key: change.key, from: change.from, to: change.to })) });
    return changes.length;
  });
  if (changed > 0) logInfo('settings.rental.updated', { changed });
  return { changed };
}
