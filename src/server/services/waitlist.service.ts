import { prisma } from '@/server/db';

export interface WaitlistRow {
  id: string;
  firstName: string;
  phone: string;
  createdAt: Date;
  notifiedAt: Date | null;
}

/**
 * Inscription au teaser. Un numéro n'est enregistré qu'une fois : une seconde inscription avec le même numéro
 * réussit sans rien changer (la cliente n'a pas à savoir si elle était déjà inscrite, et personne ne peut sonder la liste).
 */
export async function addWaitlistEntry(input: { firstName: string; phoneE164: string }, now: Date = new Date()): Promise<{ created: boolean }> {
  const existing = await prisma.waitlistEntry.findUnique({ where: { phone: input.phoneE164 }, select: { id: true } });
  if (existing) return { created: false };
  try {
    await prisma.waitlistEntry.create({ data: { firstName: input.firstName, phone: input.phoneE164, consentAt: now } });
    return { created: true };
  } catch (error) {
    // Deux envois simultanés du même numéro : le second heurte l'unicité, ce n'est pas une erreur pour la cliente.
    if (typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002') return { created: false };
    throw error;
  }
}

export async function listWaitlist(): Promise<{ total: number; rows: WaitlistRow[] }> {
  const [total, rows] = await Promise.all([
    prisma.waitlistEntry.count(),
    prisma.waitlistEntry.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, firstName: true, phone: true, createdAt: true, notifiedAt: true } }),
  ]);
  return { total, rows };
}

/** Marque les inscrites comme prévenues (à l'ouverture de la collection). */
export async function markWaitlistNotified(ids: readonly string[], now: Date = new Date()): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.waitlistEntry.updateMany({ where: { id: { in: [...ids] }, notifiedAt: null }, data: { notifiedAt: now } });
  return result.count;
}

/** Export CSV (UTF-8 avec BOM : Excel lit les accents). Les valeurs commençant par = + - @ sont neutralisées contre l'injection de formule. */
export function waitlistToCsv(rows: readonly WaitlistRow[]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [['Prénom', 'Téléphone', 'Inscrite le', 'Prévenue le'].map(cell).join(';')];
  for (const row of rows) {
    lines.push([cell(row.firstName), cell(row.phone), cell(row.createdAt.toISOString().slice(0, 10)), cell(row.notifiedAt ? row.notifiedAt.toISOString().slice(0, 10) : '')].join(';'));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
