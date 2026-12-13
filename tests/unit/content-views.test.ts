import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { whatsappHref } from '@/components/content/whatsapp';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { ConditionsView, ContactView, CustomOrdersView, FaqView, HowItWorksView, PhotographersView, type ContactLinks } from '@/components/content/ContentViews';
import { CONDITIONS_UNDER_REVIEW } from '@/content/rental-conditions';
import { rentalFaqItems } from '@/content/rental-faq';
import { siteRulesFrom } from '@/content/site-rules';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';

const RULES = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);
const WA = 'https://wa.me/2250153505327?text=Bonjour';
const count = (html: string, needle: string | RegExp): number => (typeof needle === 'string' ? html.split(needle).length - 1 : (html.match(needle) ?? []).length);
const flat = (html: string): string => html.replace(/[\u00a0\u202f]/g, ' ');
/** Les titres de section sont en calligraphie : une lettre est enveloppée dans <span class="swash">. On la remet à plat pour chercher un titre. */
const unswash = (html: string): string => html.replace(/<span class="swash">(.)<\/span>/g, '$1');

const links = (patch: Partial<ContactLinks> = {}): ContactLinks => ({ whatsappHref: WA, socials: [], email: null, phone: null, ...patch });
const views: Array<[string, () => string]> = [
  ['Comment ça marche', () => renderToStaticMarkup(createElement(HowItWorksView, { rules: RULES, whatsappHref: WA }))],
  ['FAQ', () => renderToStaticMarkup(createElement(FaqView, { items: rentalFaqItems(RULES), whatsappHref: WA }))],
  ['Conditions', () => renderToStaticMarkup(createElement(ConditionsView, { rules: RULES }))],
  ['Photographes', () => renderToStaticMarkup(createElement(PhotographersView, { whatsappHref: WA }))],
  ['Sur mesure', () => renderToStaticMarkup(createElement(CustomOrdersView, { rules: RULES, hrefs: { location: WA, achat: WA } }))],
  ['Contact', () => renderToStaticMarkup(createElement(ContactView, { links: links() }))],
];

describe('structure commune des six pages', () => {
  for (const [name, render] of views) {
    it(`${name} : un seul titre h1, un fil d’Ariane, aucune valeur manquante`, () => {
      const html = render();
      expect(count(html, '<h1')).toBe(1);
      expect(html).toContain('aria-label="Fil d’Ariane"');
      expect(html).toContain('aria-current="page"');
      expect(html).toContain('id="contenu"');
      expect(html).not.toMatch(/undefined|NaN|null|\[object|\{\{/);
    });

    it(`${name} : tous les liens internes pointent vers des pages qui existent`, () => {
      const known = new Set(['/', '/collection', '/comment-ca-marche', '/faq', '/conditions-de-location', '/photographes', '/sur-mesure', '/contact']);
      for (const match of render().matchAll(/href="(\/[^"#]*)"/g)) expect(known.has(match[1] as string)).toBe(true);
    });

    it(`${name} : les liens externes s’ouvrent sans donner accès à la fenêtre d’origine`, () => {
      for (const match of render().matchAll(/<a [^>]*href="https?:[^>]*>/g)) expect(match[0]).toContain('rel="noopener noreferrer"');
    });
  }
});

describe('Comment ça marche', () => {
  const html = flat(views[0]?.[1]() ?? '');
  const plain = html.replace(/<span class="swash">(.)<\/span>/g, '$1');

  it('13 déc. 2026 : même mise en page que « Création sur mesure » — sections et puces, ni grille, ni onglets, ni diaporama', () => {
    expect(plain).toContain('Process achat — Création');
    expect(plain).toContain('Process location — Robe');
    expect(plain).toContain('Process création personnalisée');
    // six étapes d'achat + six de location + huit étapes de la location en détail + six règles à connaître, toutes en puces
    expect(count(html, 'class="cf-list__title"')).toBe(6 + 6 + 8 + 6);
    expect(count(html, '<ul class="cf-list">')).toBe(4);
    for (const old of ['hj-card', 'hj-step', 'hj-tabs', 'cf-steps', 'cf-rules', '<article', 'pr-card']) expect(html).not.toContain(old);
  });

  it('propose la collection et WhatsApp ; sans numéro, le bouton WhatsApp disparaît sans lien cassé', () => {
    expect(html).toContain('href="/collection"');
    expect(html).toContain(`href="${WA}"`);
    const without = renderToStaticMarkup(createElement(HowItWorksView, { rules: RULES, whatsappHref: null }));
    expect(without).not.toContain('wa.me');
    expect(without).not.toContain('href="null"');
    expect(without).toContain('href="/collection"');
    // création personnalisée : sans numéro, le bouton mène à la page Sur mesure
    expect(without).toContain('href="/sur-mesure"');
  });

  it('création personnalisée : son bouton ouvre WhatsApp quand le lien est fourni', () => {
    const withCustom = renderToStaticMarkup(createElement(HowItWorksView, { rules: RULES, whatsappHref: WA, customHref: 'https://wa.me/2250153505327?text=Perso' }));
    expect(withCustom).toContain('href="https://wa.me/2250153505327?text=Perso"');
  });
});

describe('FAQ', () => {
  it('treize questions repliables, sans JavaScript', () => {
    const html = views[1]?.[1]() ?? '';
    expect(count(html, '<details')).toBe(13);
    expect(count(html, '<summary>')).toBe(13);
    expect(html).not.toContain('<script');
    expect(html).toContain('id="acompte"');
  });
});

describe('Conditions de location', () => {
  it('affiche le bandeau « en cours de validation » tant que le texte de la cliente n’est pas validé', () => {
    const html = unswash(flat(views[2]?.[1]() ?? ''));
    expect(html.includes('en cours de validation')).toBe(CONDITIONS_UNDER_REVIEW);
    expect(html).toContain('Caution');
    expect(html).toContain('Annulation');
  });
});

describe('Photographes et sur mesure', () => {
  it('photographes : aucun tarif affiché', () => {
    const visibleText = flat((views[3]?.[1]() ?? '').replace(/<[^>]+>/g, ' ')); // le numéro WhatsApp d'un lien n'est pas un tarif
    expect(visibleText).not.toMatch(/FCFA|\d/);
  });

  it('photographes (texte du 13 déc. 2026) : sections empilées sans grille ni cartes, un seul bouton WhatsApp', () => {
    const html = flat(views[3]?.[1]() ?? '').replace(/<span class="swash">(.)<\/span>/g, '$1');
    expect(html).toContain('Donnez une nouvelle dimension à vos shootings');
    expect(html).toContain('Mariage, portrait, éditorial ou campagne de marque');
    for (const title of ['À l’heure ou à la demi-journée', 'Plusieurs robes', 'Tarifs et modalités']) expect(html).toContain(title);
    expect(count(html, '<h2>')).toBe(3);
    for (const old of ['cf-rules', '<article']) expect(html).not.toContain(old);
    expect(html).toContain('Demander une offre photographe sur WhatsApp');
    expect(count(html, 'class="cf-btn"')).toBe(1);
  });

  it('sur mesure : deux parcours, chacun avec son bouton WhatsApp, jamais un seul formulaire', () => {
    const html = views[4]?.[1]() ?? '';
    expect(count(html, '<h2>')).toBe(2);
    expect(count(html, 'class="cf-btn"')).toBe(2);
    expect(html).toContain('Parler d’une robe sur mesure à louer');
    expect(html).toContain('Commander une création sur WhatsApp');
    const half = renderToStaticMarkup(createElement(CustomOrdersView, { rules: RULES, hrefs: { location: WA, achat: null } }));
    expect(count(half, 'class="cf-btn"')).toBe(1);
  });

  it('sur mesure (texte du 13 déc. 2026) : les deux parcours et leurs puces', () => {
    const html = flat(views[4]?.[1]() ?? '').replace(/<span class="swash">(.)<\/span>/g, '$1');
    expect(html).toContain('Deux possibilités, deux parcours distincts');
    expect(html).toContain('Une robe sur mesure pour la louer');
    expect(html).toContain('Une création à acheter');
    expect(html).toContain('Délai de confection estimé à environ un mois.');
    expect(html).toContain('Versez une avance de 50 % pour confirmer votre commande.');
    expect(html).toContain('Réglez le solde avant la livraison ou l’expédition.');
    const lists = html.split('<ul class="cf-list">').slice(1).join('');
    expect(count(lists, '<li>')).toBe(3 + 4);
  });
});

describe('Contact', () => {
  it('sans réseau ni courriel renseignés, aucune section « autres moyens » ; la zone de service est toujours dite', () => {
    const html = renderToStaticMarkup(createElement(ContactView, { links: links() }));
    expect(html).not.toContain('Autres moyens');
    expect(html).toContain('Bouaké uniquement');
  });

  it('affiche seulement les réseaux, le courriel et le téléphone renseignés', () => {
    const html = renderToStaticMarkup(createElement(ContactView, { links: links({ socials: [{ label: 'Instagram', href: 'https://instagram.com/leno' }], email: 'contact@exemple.test' }) }));
    expect(html).toContain('href="https://instagram.com/leno"');
    expect(html).toContain('href="mailto:contact@exemple.test"');
    expect(html).not.toContain('TikTok');
  });

  it('accueille le formulaire de contact existant dans un emplacement dédié, et seulement s’il est fourni', () => {
    const withForm = renderToStaticMarkup(createElement(ContactView, { links: links(), form: createElement('form', { id: 'formulaire' }) }));
    expect(unswash(withForm)).toContain('Nous écrire');
    expect(withForm).toContain('id="formulaire"');
    expect(unswash(renderToStaticMarkup(createElement(ContactView, { links: links() })))).not.toContain('Nous écrire');
  });

  it('aucune adresse de passage n’est publiée', () => {
    expect(flat(renderToStaticMarkup(createElement(ContactView, { links: links() })))).toMatch(/ni boutique ni adresse de passage/);
  });
});

describe('lien WhatsApp et données structurées dans la page', () => {
  it('sans numéro, pas de lien ; avec un numéro, un lien https', () => {
    expect(whatsappHref(null, 'Bonjour')).toBeNull();
    expect(whatsappHref('', 'Bonjour')).toBeNull();
    expect(whatsappHref('+225 01 53 50 53 27', 'Bonjour') ?? '').toMatch(/^https:\/\//);
  });

  it('la balise JSON-LD contient du JSON valide et ne peut pas être refermée par un texte', () => {
    const html = renderToStaticMarkup(createElement(ContentJsonLd, { data: { '@type': 'Thing', name: 'a </script> b' } }));
    expect(html.startsWith('<script type="application/ld+json">')).toBe(true);
    const body = html.replace('<script type="application/ld+json">', '').replace('</script>', '');
    expect(JSON.parse(body)).toEqual({ '@type': 'Thing', name: 'a </script> b' });
  });
});
