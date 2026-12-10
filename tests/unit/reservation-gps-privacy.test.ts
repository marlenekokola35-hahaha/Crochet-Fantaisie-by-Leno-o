import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// La position GPS d'une cliente est une donnée personnelle (plan maj 9). Ce test verrouille OÙ elle circule : si un nouveau fichier la
// lit, il doit être ajouté ici EN CONNAISSANCE DE CAUSE (jamais dans une page publique, le JSON-LD, l'analytique ou les journaux).
const ALLOWED = [
  'src/app/admin/(protege)/reservations/[id]/page.tsx',
  'src/components/shop/ReservationForm.tsx',
  'src/components/shop/ReservationModal.tsx',
  'src/lib/rental/desk/views.ts',
  'src/lib/shop/reservation-form.ts',
  'src/lib/validation/reservation-contact.schema.ts',
  'src/lib/validation/reservation.schema.ts',
  'src/server/services/reservations-admin.service.ts',
  'src/server/services/reservations.service.ts',
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('position GPS : où elle circule (donnée personnelle)', () => {
  it('la page de confirmation, publique et accessible par référence, ne sélectionne jamais la position', () => {
    const source = readFileSync('src/server/services/reservations.service.ts', 'utf8');
    const select = /const RESERVATION_SELECT = \{([\s\S]*?)\} satisfies/.exec(source)?.[1] ?? '';
    expect(select.length).toBeGreaterThan(100);
    expect(select).not.toMatch(/deliveryLatitude|deliveryLongitude/);
  });

  it('seuls les fichiers prévus manipulent la position (ni page publique, ni JSON-LD, ni analytique, ni journaux)', () => {
    const found = walk('src')
      .filter((file) => /deliveryLatitude|deliveryLongitude|deliveryPosition/.test(readFileSync(file, 'utf8')))
      .map((file) => file.split('\\').join('/'))
      .sort();
    expect(found).toEqual([...ALLOWED].sort());
  });
});
