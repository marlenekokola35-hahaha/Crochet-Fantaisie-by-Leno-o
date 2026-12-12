import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRAND_CONTACT } from '@/content/teaser';
import { whatsappLink } from '@/lib/shop/whatsapp';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf-8');

// Numéro WhatsApp de la marque (CDC D-42) : une seule valeur, partout.
describe('numéro WhatsApp de la marque', () => {
  it('le lien wa.me du site est celui de la marque', () => {
    expect(whatsappLink(BRAND_CONTACT.phone)).toBe('https://wa.me/2250709062550');
  });

  it('le seed crée les Réglages avec ce numéro (source unique : BRAND_CONTACT)', () => {
    const seed = read('prisma/seed.ts');
    expect(seed).toContain("from '../src/content/teaser'");
    expect(seed).toContain('process.env.SEED_SELLER_WHATSAPP?.trim() || BRAND_WHATSAPP');
    // Le seed ne réécrit jamais un numéro saisi : `update: {}` reste en place pour la ligne existante.
    expect(seed).toMatch(/update: \{\},\s*create: \{\s*id: 'singleton'/);
  });

  it('la migration remplace le numéro personnel une seule fois, par le bon numéro', () => {
    const sql = read('prisma/migrations/20261212100000_brand_whatsapp/migration.sql');
    const value = /SET "sellerWhatsApp" = '([^']+)'/.exec(sql)?.[1] ?? '';
    expect(whatsappLink(value)).toBe(whatsappLink(BRAND_CONTACT.phone));
    expect(sql).toContain(`WHERE "id" = 'singleton'`);
  });
});
