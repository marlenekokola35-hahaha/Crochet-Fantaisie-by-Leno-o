import { describe, expect, it } from 'vitest';
import { LANDING_VIEWPORT_RATIO, dockProgress, dockRange, dockTransform, easeDock, linksFade, snapProgress, transformCss } from '@/lib/shop/footer-dock';

const measure = { viewportHeight: 800, footerTop: 3000, logoCenter: 3150, maxScroll: 3400 };

describe('logo de l’en-tête qui rejoint le pied de page', () => {
  it('le trajet commence quand le pied de page touche le bas de l’écran', () => {
    expect(dockRange(measure).start).toBe(2200);
  });

  it('il finit quand l’emplacement du logo est à mi-écran, ou en bas de la page si elle s’arrête avant', () => {
    expect(dockRange(measure).end).toBe(3150 - 800 * LANDING_VIEWPORT_RATIO);
    expect(dockRange({ ...measure, maxScroll: 2500 }).end).toBe(2500);
  });

  it('la progression va de 0 à 1 et ne déborde jamais', () => {
    const range = dockRange(measure);
    expect(dockProgress(0, range)).toBe(0);
    expect(dockProgress(range.start, range)).toBe(0);
    expect(dockProgress((range.start + range.end) / 2, range)).toBeCloseTo(0.5);
    expect(dockProgress(range.end, range)).toBe(1);
    expect(dockProgress(99999, range)).toBe(1);
  });

  it('une page courte (pied de page déjà visible en haut) : le logo est posé dès le départ, sans intervalle nul', () => {
    const range = dockRange({ viewportHeight: 900, footerTop: 300, logoCenter: 420, maxScroll: 0 });
    expect(range.end).toBeGreaterThan(range.start);
    expect(dockProgress(0, range)).toBe(1);
  });

  it('l’adoucissement garde les extrémités', () => {
    expect(easeDock(0)).toBe(0);
    expect(easeDock(1)).toBe(1);
    expect(easeDock(0.5)).toBe(0.5);
    expect(easeDock(-1)).toBe(0);
    expect(easeDock(2)).toBe(1);
  });

  it('le logo part de sa place d’en-tête (0) et se pose pile sur l’emplacement du pied de page (1), taille comprise', () => {
    const header = { cx: 720, cy: 56, width: 88 };
    const footer = { cx: 160, cy: 540, width: 120 };
    const resting = dockTransform(0, header, footer);
    expect(resting.x).toBeCloseTo(0);
    expect(resting.y).toBeCloseTo(0);
    expect(resting.scale).toBe(1);
    const landed = dockTransform(1, header, footer);
    expect(header.cx + landed.x).toBe(footer.cx);
    expect(header.cy + landed.y).toBe(footer.cy);
    expect(header.width * landed.scale).toBeCloseTo(footer.width);
    expect(dockTransform(0.5, header, footer).x).toBeCloseTo(-280);
  });

  it('les liens ont disparu avant l’arrivée du logo', () => {
    expect(linksFade(0)).toBe(0);
    expect(linksFade(0.1)).toBe(0);
    expect(linksFade(0.3)).toBeCloseTo(0.5);
    expect(linksFade(0.5)).toBe(1);
    expect(linksFade(1)).toBe(1);
  });

  it('« réduire les animations » : pas de trajet, un seul saut', () => {
    expect(snapProgress(0)).toBe(0);
    expect(snapProgress(0.49)).toBe(0);
    expect(snapProgress(0.5)).toBe(1);
    expect(snapProgress(1)).toBe(1);
  });

  it('transformation CSS : déplacement et échelle seulement (rien qui force une remise en page)', () => {
    expect(transformCss({ x: -280.123, y: 484, scale: 1.3636 })).toBe('translate3d(-280.12px, 484.00px, 0) scale(1.3636)');
  });
});
