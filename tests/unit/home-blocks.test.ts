import { describe, expect, it } from 'vitest';

import { ABOUT } from '@/content/about';
import { HOME_ABOUT, HOME_COLLECTION, HOME_CUSTOM, HOME_FAQ, HOME_FINAL, HOME_GALLERY, HOME_GALLERY_BLOCK, HOME_OCCASIONS, HOME_PHOTOGRAPHERS, HOME_STATS, HOME_VIDEOS_BLOCK } from '@/content/home';
import { rentalFaqItems } from '@/content/rental-faq';
import { siteRulesFrom } from '@/content/site-rules';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

const RULES = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);

describe('titres éditoriaux (CDC §21.5)', () => {
  const titles = [
    HOME_STATS.title,
    HOME_ABOUT.title,
    HOME_COLLECTION.title,
    'Étapes',
    HOME_OCCASIONS.title,
    HOME_PHOTOGRAPHERS.title,
    HOME_CUSTOM.title,
    HOME_GALLERY_BLOCK.title,
    HOME_VIDEOS_BLOCK.title,
    HOME_FAQ.title,
    HOME_FINAL.title,
    ABOUT.pageTitle,
    ...ABOUT.sections.map((section) => section.title),
    ABOUT.closing.title,
  ];

  it('un ou deux mots, pas plus', () => {
    for (const title of titles) expect(title.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
  });

  it('huit lettres au plus par mot : le titre tient dans sa petite marge, même sur téléphone', () => {
    for (const title of titles) for (const word of title.split(/\s+/)) expect(word.replace(/[’']/g, '').length).toBeLessThanOrEqual(8);
  });
});

describe('accueil : blocs alimentés par des textes déjà validés', () => {
  it('chaque question de l’extrait de FAQ existe dans la FAQ complète', () => {
    const ids = new Set(rentalFaqItems(RULES).map((item) => item.id));
    for (const id of HOME_FAQ.ids) expect(ids.has(id)).toBe(true);
  });

  it('cinq moments (Gala retiré le 13 déc. 2026), sans doublon', () => {
    expect(HOME_OCCASIONS.items).toEqual(['Mariage', 'Anniversaire', 'Cérémonie', 'Soirée', 'Shooting']);
    expect(new Set(HOME_OCCASIONS.items).size).toBe(5);
  });

  it('la galerie reste vide tant qu’aucune vraie photo n’est fournie (le bloc est alors retiré)', () => {
    expect(HOME_GALLERY).toHaveLength(0);
  });
});
