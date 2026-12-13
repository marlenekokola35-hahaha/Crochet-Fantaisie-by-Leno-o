import { describe, expect, it } from 'vitest';
import { buildHeaderLinks, buildMenuItems, splitMenuItems } from '@/lib/shop/menu';

describe('menu plein écran (CDC §17.1)', () => {
  it('teaser (réservation fermée) : seules les pages qui existent sont proposées', () => {
    expect(buildMenuItems({ reservationEnabled: false, showContact: true })).toEqual([
      { label: 'Accueil', href: '/' },
      { label: 'À propos', href: '/a-propos' },
      { label: 'Contact', href: '/#contact' },
    ]);
  });

  it('sans moyen de contact confirmé, pas de lien Contact', () => {
    expect(buildMenuItems({ reservationEnabled: false, showContact: false }).map((item) => item.label)).toEqual(['Accueil', 'À propos']);
  });

  it('réservation ouverte (12 déc. 2026) : Accueil, À propos, Collection, Contact en grand, puis Comment ça marche, Sur mesure et FAQ en petit', () => {
    const items = buildMenuItems({ reservationEnabled: true, showContact: false });
    expect(items).toEqual([
      { label: 'Accueil', href: '/' },
      { label: 'À propos', href: '/a-propos' },
      { label: 'Collection', href: '/collection' },
      { label: 'Contact', href: '/#contact' },
      { label: 'Comment ça marche', href: '/comment-ca-marche', minor: true },
      { label: 'Sur mesure', href: '/sur-mesure', minor: true },
      { label: 'FAQ', href: '/faq', minor: true },
    ]);
  });

  it('même navigation que sur ordinateur : les liens principaux sont ceux de l’en-tête (plus Accueil, via le logo)', () => {
    const { major, minor } = splitMenuItems(buildMenuItems({ reservationEnabled: true, showContact: true }));
    const header = buildHeaderLinks({ reservationEnabled: true, showContact: true }).map((link) => link.label);
    expect(major.map((item) => item.label)).toEqual(['Accueil', ...header.filter((label) => label !== 'Comment ça marche')]);
    expect(minor.map((item) => item.label)).toEqual(['Comment ça marche', 'Sur mesure', 'FAQ']);
    expect(minor.every((item) => item.minor)).toBe(true);
  });

  it('réservation fermée : aucun lien secondaire (ces pages n’existent pas)', () => {
    expect(buildMenuItems({ reservationEnabled: false, showContact: true }).some((item) => item.minor)).toBe(false);
  });

  it('en-tête : plus de lien Photographes, Contact mène à la section de l’accueil', () => {
    expect(buildHeaderLinks({ reservationEnabled: true, showContact: false })).toEqual([
      { label: 'À propos', href: '/a-propos' },
      { label: 'Collection', href: '/collection' },
      { label: 'Comment ça marche', href: '/comment-ca-marche' },
      { label: 'Contact', href: '/#contact' },
    ]);
  });
});
