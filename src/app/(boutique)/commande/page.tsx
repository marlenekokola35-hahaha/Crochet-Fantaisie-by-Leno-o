import type { Metadata } from 'next';
import { CheckoutLite } from '@/components/shop/CheckoutLite';
import { prisma } from '@/server/db';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Ma commande', robots: { index: false } };

export default async function CommandePage({ searchParams }: { searchParams: { ref?: string } }) {
  const zones = await prisma.deliveryZone.findMany({ where: { type: 'INTERIOR', isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, fee: true } });
  return <CheckoutLite zones={zones} reference={searchParams.ref ?? null} />;
}
