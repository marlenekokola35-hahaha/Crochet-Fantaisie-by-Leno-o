import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DressScene } from '@/components/landing/DressScene';
import { StatsBand } from '@/components/landing/StatsBand';

const style = (file: string) => readFileSync(path.join(process.cwd(), 'src/styles', file), 'utf8');
const rule = (css: string, selector: string) => css.split('\n').find((line) => line.includes(selector)) ?? '';

describe('accueil 15 déc. : scène 3D, titre centré, toute la scène monte avec le texte', () => {
  const html = renderToStaticMarkup(
    <DressScene>
      <p id="suite">Texte d’introduction</p>
    </DressScene>,
  );

  it('le titre est DANS la scène épinglée (donc centré avec elle) et le texte d’introduction vient APRÈS la zone épinglée', () => {
    const order = ['intro3d__pin', 'intro3d__stage', 'intro3d__canvas', 'intro3d__title'].map((name) => html.indexOf(name));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order.every((index) => index > -1)).toBe(true);
    expect(html.indexOf('id="suite"')).toBeGreaterThan(html.lastIndexOf('</h2>')); // le texte n'est plus posé sur la scène
    expect(html).not.toMatch(/intro3d__hero|intro3d__content/);
  });

  it('styles : scène épinglée 200 % de la hauteur d’écran, titre centré et plus collé en haut, texte qui suit dans le flux', () => {
    const css = style('home-intro.css');
    expect(rule(css, '.intro3d__pin {')).toMatch(/height: 300svh/);
    expect(rule(css, '.intro3d__stage {')).toMatch(/position: sticky; top: 0;[^}]*display: grid; place-items: center;[^}]*height: 100svh/);
    const title = rule(css, 'main#contenu .intro3d__title {');
    expect(title).toMatch(/position: relative/);
    expect(title).not.toMatch(/sticky/); // plus de titre collé pendant que le texte monte
    expect(rule(css, '.intro3d > :not(.intro3d__pin)')).toMatch(/position: relative; z-index: 1/);
  });
});

describe('accueil 15 déc. : chiffres agrandis', () => {
  const stats = { customers: 50, deliveries: 1250 } as unknown as Parameters<typeof StatsBand>[0]['stats'];
  const html = renderToStaticMarkup(<StatsBand stats={stats} />);

  it('chaque chiffre transmet son nombre de caractères au style (la taille s’adapte à la colonne)', () => {
    expect(html).toContain('--stat-chars:3'); // « +50 »
    expect(html).toContain('--stat-chars:6'); // « +1 250 » (espace insécable comprise)
    expect(html).toContain('+50');
  });

  it('styles : le chiffre remplit sa colonne (cqi ÷ caractères), plancher 2,5 rem, plafond 8 rem, sans retour à la ligne', () => {
    const css = style('editorial.css');
    expect(rule(css, '.ed__stat {')).toMatch(/container-type: inline-size/);
    const value = rule(css, '.ed__stat-value {');
    expect(value).toMatch(/font-size: clamp\(2\.5rem, calc\(100cqi \/ \(var\(--stat-chars, 3\) \* 0\.7\)\), 8rem\)/);
    expect(value).toMatch(/white-space: nowrap/);
    expect(value).not.toContain('3.75rem'); // l'ancien plafond (60 px)
  });
});
