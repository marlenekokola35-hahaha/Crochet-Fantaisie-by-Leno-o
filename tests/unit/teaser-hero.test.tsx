import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HomeIntro } from '@/components/landing/HomeIntro';
import { Teaser } from '@/components/shop/Teaser';
import { OPEN_HOME, TEASER } from '@/content/teaser';

describe('héros de l’accueil : logo au centre et accroche', () => {
  it('réserve l’emplacement du logo et affiche l’accroche dessous, titre masqué à l’écran', () => {
    for (const reservationOpen of [true, false]) {
      const html = renderToStaticMarkup(<Teaser contactEmail={null} reservationOpen={reservationOpen} />);
      expect(html).toContain('data-hero-logo-slot');
      expect(html).toContain('Tissées avec passion, portées avec élégance.');
      expect(html).toMatch(/<h1 id="teaser-title" class="visually-hidden">[^<{}]+<\/h1>/);
      expect(html.indexOf('data-hero-logo-slot')).toBeLessThan(html.indexOf('hero-logo-tagline'));
      expect(html).not.toContain('<img'); // un seul logo dans la page : celui de l'en-tête
    }
  });

  it('réservation ouverte : bouton « Voir notre collection » sous l’accroche ; fermée : pas de bouton', () => {
    const open = renderToStaticMarkup(<Teaser contactEmail={null} reservationOpen />);
    expect(open).toContain('href="/collection"');
    expect(open).toContain('Voir notre collection');
    expect(open.indexOf('hero-logo-tagline')).toBeLessThan(open.indexOf('hero-collection'));
    expect(renderToStaticMarkup(<Teaser contactEmail={null} reservationOpen={false} />)).not.toContain('hero-collection');
  });

  it('fond vidéo : celui du site par défaut ; la vidéo publiée depuis /admin/videos le remplace', () => {
    expect(renderToStaticMarkup(<Teaser contactEmail={null} reservationOpen />)).toContain('class="hero-video"');
    const managed = renderToStaticMarkup(<Teaser contactEmail={null} reservationOpen heroVideo={{ id: 'v1', kind: 'FILE', src: 'https://res.cloudinary.com/demo/video/upload/v1/hero.mp4', poster: 'https://res.cloudinary.com/demo/video/upload/v1/hero.jpg' } as never} />);
    // Rendu serveur : l'image fixe (poster) ; la lecture démarre côté navigateur.
    expect(managed).toContain('class="teaser-video"');
    expect(managed).not.toContain('class="hero-video"');
  });

  it('les coordonnées (numéro de la marque, e-mail) sont dans le bloc d’introduction, sans ancre « contact » en double avec la section finale', () => {
    const html = renderToStaticMarkup(<HomeIntro contactEmail="marque@exemple.com" reservationOpen />);
    expect(html).toContain('href="https://wa.me/2250709062550"');
    expect(html).toContain('+225 07 09 06 25 50');
    expect(html).toContain('href="mailto:marque@exemple.com"');
    expect(html).not.toContain('id="contact"');
    expect(renderToStaticMarkup(<Teaser contactEmail="marque@exemple.com" reservationOpen />)).not.toContain('hero-contact');
  });

  it('l’accroche de la marque est la même, réservation ouverte ou non', () => {
    expect(OPEN_HOME.tagline).toBe(TEASER.tagline);
  });
});
