import { describe, expect, it } from 'vitest';
import { buildHeaderLinks, buildMenuItems } from '@/lib/shop/menu';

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

  it('réservation ouverte : les pages de l’étape 8 sont proposées, Contact mène à la section de l’accueil', () => {
    const items = buildMenuItems({ reservationEnabled: true, showContact: false });
    expect(items).toEqual([
      { label: 'Accueil', href: '/' },
      { label: 'La collection', href: '/collection' },
      { label: 'Comment ça marche', href: '/comment-ca-marche' },
      { label: 'Sur mesure', href: '/sur-mesure' },
      { label: 'À propos', href: '/a-propos' },
      { label: 'Contact', href: '/#contact' },
    ]);
  });

  it('en-tête : plus de lien Photographes, Contact mène à la section de l’accueil', () => {
    expect(buildHeaderLinks({ reservationEnabled: true, showContact: false })).toEqual([
      { label: 'À propos', href: '/a-propos' },
      { label: 'Collection', href: '/collection' },
      { label: 'Contact', href: '/#contact' },
    ]);
  });
});
