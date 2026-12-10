import { describe, expect, it } from 'vitest';

import type { LegalSection } from '@/content/cookies';
import { TERMS_TEXTS_VALIDATED } from '@/content/legal-status';
import { rentalConditions } from '@/content/rental-conditions';
import { hours, percent, siteRulesFrom } from '@/content/site-rules';
import { TERMS_CGU_TITLE, TERMS_CGV_TITLE, termsCguIntro, termsCguSections, termsCgvIntro, termsCgvSections } from '@/content/terms-pages';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

const RULES = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);
const CHANGED = siteRulesFrom({ ...RENTAL_SETTINGS_DEFAULTS, downPaymentPercent: 30, holdHours: 72, depositRefundHours: 36 });
const flatten = (sections: LegalSection[]) => sections.flatMap((section) => [section.title, ...section.paragraphs, ...(section.items ?? [])]).join('\n');

const cgv = (rules = RULES) => termsCgvSections({ storeName: 'Crochet Fantaisie by Leno’o', rules });
const cgu = (rules = RULES) => termsCguSections({ storeName: 'Crochet Fantaisie by Leno’o', rules });

describe('CGU et CGV de Crochet Fantaisie (Module 8, mode juridique)', () => {
  it('restent provisoires tant qu’un juriste ne les a pas validées', () => {
    expect(TERMS_TEXTS_VALIDATED).toBe(false);
  });

  it('ne contiennent aucun crochet, marqueur « à compléter » ni contenu inventé (RM-42)', () => {
    for (const text of [flatten(cgv()), flatten(cgu()), TERMS_CGV_TITLE, TERMS_CGU_TITLE, termsCgvIntro('X'), termsCguIntro('X')]) {
      expect(text).not.toMatch(/\[[^\]]*\]|TODO|À COMPLÉTER|XXX|🟡|❓|lorem/i);
    }
  });

  it('vouvoient la cliente et ne contiennent aucun argument marketing ni promesse', () => {
    for (const text of [flatten(cgv()), flatten(cgu())]) {
      expect(text).not.toMatch(/(?<![\p{L}])(tu|ton|ta|tes|toi)(?![\p{L}])/iu); // « êtes » ne doit pas être pris pour « tes »
      expect(text).not.toMatch(/garanti|satisfait ou remboursé|exceptionnel|unique en son genre|sous 24 ?h chrono/i);
    }
  });

  it('n’affirment rien qui ne soit pas décidé : ni rétractation, ni TVA, ni plafond de responsabilité, ni garantie légale', () => {
    for (const text of [flatten(cgv()), flatten(cgu())]) {
      expect(text).not.toMatch(/rétractation|\bTVA\b|taxes? incluses?|plafon|garantie légale|dommages-intérêts|indemnité/i);
    }
  });

  it('ne reprennent rien de la boutique d’origine (produits, Abidjan, retours de cosmétiques)', () => {
    for (const text of [flatten(cgv()), flatten(cgu())]) expect(text).not.toMatch(/Abidjan|cosmétique|Meëra|Awa Beauty|panier|variante|livraison internationale/i);
  });

  it('CGV : reprennent mot pour mot chaque condition de la page Conditions de location (source unique)', () => {
    const text = flatten(cgv());
    for (const section of rentalConditions(RULES)) {
      expect(text).toContain(section.title);
      for (const paragraph of section.paragraphs) expect(text).toContain(paragraph);
    }
  });

  it('CGV : les nombres suivent les réglages de la location', () => {
    const changed = flatten(cgv(CHANGED));
    // Les nombres sont écrits avec une espace insécable : on compare avec les mêmes fonctions de mise en forme que le texte.
    expect(changed).toContain(`acompte de ${percent(30)}`);
    expect(changed).toContain(`pendant ${hours(72)}`);
    expect(changed).toContain(`au plus tard ${hours(36)}`);
    expect(changed).not.toContain(`acompte de ${percent(50)}`);
  });

  it('CGU : le délai de blocage suit les réglages', () => {
    expect(flatten(cgu(CHANGED))).toContain(`pendant ${hours(72)}`);
  });

  it('décrivent le parcours réel : acceptation par case à cocher, contrat signé à la livraison, location à Bouaké uniquement', () => {
    const text = flatten(cgv());
    expect(text).toContain('J’ai lu les règles de location ci-dessus et je les accepte');
    expect(text).toContain('contrat signé à la livraison');
    expect(text).toContain('à Bouaké uniquement');
  });

  it('CGV : le droit applicable est le droit ivoirien et les actes uniformes de l’OHADA (loi 2013-546, art. 3, 8, 9)', () => {
    expect(flatten(cgv())).toContain('Le droit ivoirien s’applique, y compris les actes uniformes de l’OHADA.');
  });

  it('chaque section a un identifiant unique et un titre', () => {
    for (const sections of [cgv(), cgu()]) {
      const ids = sections.map((section) => section.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const section of sections) expect(section.title.length).toBeGreaterThan(3);
    }
  });

  it('CGV : affichent l’identité du vendeur et un moyen de contact (loi 2013-546, art. 5)', () => {
    const sections = cgv();
    expect(sections.some((section) => section.showIdentity)).toBe(true);
    expect(sections.some((section) => section.showContact)).toBe(true);
  });
});
