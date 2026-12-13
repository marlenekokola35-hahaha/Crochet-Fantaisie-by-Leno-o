import { STORE_SETTINGS_ID } from '@/lib/constants/store';
import { activePromotion, promotionSchema, type Promotion } from '@/lib/shop/promotion';
import { prisma } from '@/server/db';

/** Lecture tolérante : sans la colonne (migration pas encore passée), la boutique reste en ligne. */
async function readRaw(): Promise<unknown> {
  try {
    const row = await prisma.storeSettings.findUnique({ where: { id: STORE_SETTINGS_ID }, select: { promotion: true } });
    return row?.promotion ?? null;
  } catch {
    return null;
  }
}

export async function getPromotion(): Promise<Promotion | null> {
  const parsed = promotionSchema.safeParse(await readRaw());
  return parsed.success ? parsed.data : null;
}
export const getActivePromotion = async () => activePromotion(await readRaw());
export const getPromoPercent = async () => (await getActivePromotion())?.percent ?? 0;

export async function savePromotion(promotion: Promotion): Promise<void> {
  await prisma.storeSettings.update({ where: { id: STORE_SETTINGS_ID }, data: { promotion } });
}
