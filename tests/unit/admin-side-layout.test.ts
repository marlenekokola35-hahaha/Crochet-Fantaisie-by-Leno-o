import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.join(process.cwd(), 'src/styles/admin.css'), 'utf8');
/** Dernière règle écrite pour ce sélecteur : celle de l'ordinateur (dans la requête ≥ 900 px), qui suit la règle « masquée » du téléphone. */
const rule = (selector: string) => {
  const found = css.split('\n').filter((line) => line.trim().startsWith(`${selector} {`)).pop();
  if (!found) throw new Error(`Règle introuvable : ${selector}`);
  return found;
};

describe('barre latérale de l’admin (ordinateur)', () => {
  const side = rule('.admin-root .admin-side');

  it('est ancrée en haut ET en bas de la fenêtre : elle remplit toujours la zone visible, même quand les barres du navigateur se masquent', () => {
    expect(side).toContain('position: fixed');
    expect(side).toContain('top: 0');
    expect(side).toContain('bottom: 0');
    expect(side).toContain('left: 0');
  });

  it('n’a plus de hauteur calculée en unités de fenêtre (100vh / 100dvh se mettaient à jour trop tard sur les tablettes et téléphones en mode « ordinateur »)', () => {
    expect(side).not.toMatch(/height:\s*100d?vh/);
  });

  it('suit la largeur de la colonne (dépliée ou repliée) et tient compte de la zone de sécurité en bas', () => {
    expect(side).toContain('width: var(--a-side-w)');
    expect(side).toContain('env(safe-area-inset-bottom');
  });

  it('la colonne de la grille garde la place de la barre (sa largeur ne dépend pas de la barre elle-même)', () => {
    expect(css).toContain('grid-template-columns: var(--a-side-w) minmax(0, 1fr)');
  });
});
