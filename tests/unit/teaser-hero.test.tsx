import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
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

  it('affiche le numéro de la marque et l’e-mail, sans ancre « contact » en double avec la section finale', () => {
    const html = renderToStaticMarkup(<Teaser contactEmail="marque@exemple.com" reservationOpen />);
    expect(html).toContain('href="https://wa.me/2250709062550"');
    expect(html).toContain('+225 07 09 06 25 50');
    expect(html).toContain('href="mailto:marque@exemple.com"');
    expect(html).not.toContain('id="contact"');
  });

  it('l’accroche de la marque est la même, réservation ouverte ou non', () => {
    expect(OPEN_HOME.tagline).toBe(TEASER.tagline);
  });
});
