import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { EVENT_LABELS, FUNNEL_EVENTS, SCENE_LABELS, SCENE_TARGETS, STORED_EVENT_TYPES, TARGET_LABELS, TRACK_TARGETS } from '@/lib/analytics/events';

// Garde-fou du lot G : la liste fermée des boutons suivis et ce que les composants posent réellement doivent rester d'accord.
// Un `data-track` hors liste serait ignoré en silence (le navigateur n'envoie rien) ; un identifiant de la liste jamais posé est du code mort.

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

const SOURCES = tsxFiles(join(process.cwd(), 'src')).map((path) => readFileSync(path, 'utf8'));
const ALL = SOURCES.join('\n');

describe('analytique du parcours de location (lot G)', () => {
  it('chaque data-track posé dans le code appartient à la liste fermée', () => {
    const used = [...ALL.matchAll(/data-track="([a-z_]+)"/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(10);
    for (const value of used) expect(TRACK_TARGETS as readonly string[]).toContain(value);
  });

  it('chaque identifiant de la liste est posé quelque part (aucun code mort)', () => {
    for (const target of TRACK_TARGETS) expect(ALL.includes(`"${target}"`) || ALL.includes(`'${target}'`)).toBe(true);
  });

  it('chaque bouton, étape de scène et type stocké a son libellé pour l’onglet Analytics', () => {
    for (const target of TRACK_TARGETS) expect(TARGET_LABELS[target].length).toBeGreaterThan(3);
    for (const target of SCENE_TARGETS) expect(SCENE_LABELS[target].length).toBeGreaterThan(3);
    for (const type of STORED_EVENT_TYPES) expect(EVENT_LABELS[type].length).toBeGreaterThan(3);
  });

  it('le parcours de réservation compte cinq étapes, sans montant ni donnée de cliente, et plus aucune étape de panier', () => {
    expect([...FUNNEL_EVENTS]).toEqual(['dress_view', 'dates_selected', 'request_started', 'request_submitted', 'deposit_paid']);
    expect(ALL).not.toMatch(/add_to_cart|checkout_started|order_submitted|product_view/);
  });

  it('la fiche robe est mesurée sous /robe/, jamais sous l’ancienne adresse /produit/', () => {
    const tracker = readFileSync(join(process.cwd(), 'src/components/shop/AnalyticsTracker.tsx'), 'utf8');
    expect(tracker).toContain("pathname.startsWith('/robe/')");
    expect(tracker).not.toContain("'/produit/'");
  });
});
