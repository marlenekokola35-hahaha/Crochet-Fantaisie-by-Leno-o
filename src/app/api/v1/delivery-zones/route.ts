import { prisma } from '@/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await prisma.deliveryZone.findMany({ where: { type: 'INTERIOR', isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, fee: true } }));
}
