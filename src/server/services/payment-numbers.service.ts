import { Prisma } from '@prisma/client';
import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { parsePaymentNumbers } from '@/lib/rental/desk/messages';
import type { PaymentNumbers } from '@/lib/validation/payment-numbers.schema';
import { prisma } from '@/server/db';
import { HttpError } from '@/server/http';
import { recordAudit, resolveActor } from '@/server/services/rental-audit';

const LABEL_TO_KEY: Record<string, keyof PaymentNumbers> = { Wave: 'wave', 'Orange Money': 'orange', 'MTN Money': 'mtn', 'Moov Money': 'moov' };

export async function getPaymentNumbers(): Promise<Required<PaymentNumbers>> {
  const settings = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { paymentNumbers: true } });
  const result: Required<PaymentNumbers> = { wave: '', orange: '', mtn: '', moov: '' };
  for (const entry of parsePaymentNumbers(settings?.paymentNumbers)) {
    const key = LABEL_TO_KEY[entry.label];
    if (key) result[key] = entry.number;
  }
  return result;
}

/** Remplace les numéros de paiement des réglages. Un champ vide retire le numéro ; aucun numéro = `null` (les messages n'en citent aucun). */
export async function updatePaymentNumbers(input: PaymentNumbers, admin: unknown): Promise<void> {
  const entries = (Object.entries(input) as Array<[keyof PaymentNumbers, string | undefined]>).filter((entry): entry is [keyof PaymentNumbers, string] => Boolean(entry[1]));
  await prisma.$transaction(async (tx) => {
    const exists = await tx.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { id: true } });
    if (!exists) throw new HttpError(503, 'SERVICE_UNAVAILABLE', 'Les réglages de la boutique ne sont pas encore créés (lance `npm run db:seed`).');
    await tx.storeSettings.update({ where: { id: STORE_SETTINGS_ID }, data: { paymentNumbers: entries.length === 0 ? Prisma.DbNull : Object.fromEntries(entries) } });
    // Le journal garde les opérateurs renseignés, pas les numéros eux-mêmes.
    await recordAudit(tx, 'settings.payment-numbers', await resolveActor(tx, admin), { operators: entries.map(([key]) => key) });
  });
}
