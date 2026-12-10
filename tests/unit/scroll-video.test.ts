import { describe, expect, it } from 'vitest';

import {
  activeBeatIndex,
  clamp01,
  pickSource,
  sectionProgress,
  smoothTime,
  timeForProgress,
} from '@/lib/scroll-video';

describe('clamp01', () => {
  it('borne entre 0 et 1 et neutralise les valeurs invalides', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.4)).toBe(0.4);
    expect(clamp01(7)).toBe(1);
    expect(clamp01(NaN)).toBe(0);
    expect(clamp01(Infinity)).toBe(0);
  });
});

describe('sectionProgress', () => {
  // Section de 4 écrans (4000 px) dans une fenêtre de 1000 px : la scène reste collée pendant 3000 px.
  it('vaut 0 tant que la section n\'a pas atteint le haut de l\'écran', () => {
    expect(sectionProgress(600, 4000, 1000)).toBe(0);
    expect(sectionProgress(0, 4000, 1000)).toBe(0);
  });

  it('avance avec le défilement', () => {
    expect(sectionProgress(-1500, 4000, 1000)).toBe(0.5);
    expect(sectionProgress(-750, 4000, 1000)).toBe(0.25);
  });

  it('vaut 1 une fois la scène relâchée', () => {
    expect(sectionProgress(-3000, 4000, 1000)).toBe(1);
    expect(sectionProgress(-3600, 4000, 1000)).toBe(1);
  });

  it('vaut 0 quand la section n\'est pas plus haute que la fenêtre', () => {
    expect(sectionProgress(-200, 1000, 1000)).toBe(0);
    expect(sectionProgress(-200, 800, 1000)).toBe(0);
  });
});

describe('timeForProgress', () => {
  it('place l\'instant dans la vidéo, avec une marge avant la dernière image', () => {
    expect(timeForProgress(0, 6)).toBe(0);
    expect(timeForProgress(0.5, 6)).toBeCloseTo(2.98, 5);
    expect(timeForProgress(1, 6)).toBeCloseTo(5.96, 5);
  });

  it('renvoie 0 tant que la durée est inconnue', () => {
    expect(timeForProgress(0.7, 0)).toBe(0);
    expect(timeForProgress(0.7, NaN)).toBe(0);
  });

  it('borne la progression', () => {
    expect(timeForProgress(3, 6)).toBeCloseTo(5.96, 5);
    expect(timeForProgress(-1, 6)).toBe(0);
  });
});

describe('smoothTime', () => {
  it('se rapproche de la cible sans la dépasser', () => {
    const next = smoothTime(0, 4, 6);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(4);
  });

  it('se pose sur la cible quand l\'écart est minuscule', () => {
    expect(smoothTime(3.995, 4, 6)).toBe(4);
  });

  it('converge en un nombre fini de pas', () => {
    let current = 0;
    let steps = 0;
    while (current !== 4 && steps < 200) {
      current = smoothTime(current, 4, 6);
      steps += 1;
    }
    expect(current).toBe(4);
    expect(steps).toBeLessThan(200);
  });

  it('recule quand on remonte la page', () => {
    expect(smoothTime(4, 1, 6)).toBeLessThan(4);
  });

  it('reste dans la durée de la vidéo', () => {
    expect(smoothTime(5.9, 99, 6)).toBeLessThanOrEqual(6);
    expect(smoothTime(1, 3, 0)).toBe(0);
  });
});

describe('activeBeatIndex', () => {
  const starts = [0, 0.2, 0.45, 0.7];

  it('vaut -1 avant la première légende', () => {
    expect(activeBeatIndex(-0.1, starts)).toBe(-1);
  });

  it('choisit la dernière légende atteinte', () => {
    expect(activeBeatIndex(0, starts)).toBe(0);
    expect(activeBeatIndex(0.19, starts)).toBe(0);
    expect(activeBeatIndex(0.2, starts)).toBe(1);
    expect(activeBeatIndex(0.5, starts)).toBe(2);
    expect(activeBeatIndex(1, starts)).toBe(3);
  });

  it('gère une liste vide', () => {
    expect(activeBeatIndex(0.5, [])).toBe(-1);
  });
});

describe('pickSource', () => {
  const both = { portrait: '/video/robe-9x16.mp4', landscape: '/video/robe-16x9.mp4' };

  it('prend le format portrait sur un écran vertical', () => {
    expect(pickSource(true, both)).toBe('/video/robe-9x16.mp4');
  });

  it('prend le format paysage sinon', () => {
    expect(pickSource(false, both)).toBe('/video/robe-16x9.mp4');
  });

  it('retombe sur le paysage quand la version portrait manque', () => {
    expect(pickSource(true, { landscape: '/video/robe-16x9.mp4' })).toBe('/video/robe-16x9.mp4');
  });
});
