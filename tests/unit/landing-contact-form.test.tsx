import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LandingContactForm } from '@/components/landing/LandingContactForm';
import { HOME_CONTACT } from '@/content/home';
import { CONTACT_LIMITS } from '@/lib/constants/contact';

// Rendu serveur RÉEL du formulaire de contact de l'accueil (ce que reçoit le navigateur avant que le script démarre).
const html = renderToStaticMarkup(<LandingContactForm whatsappHref="https://wa.me/2250700000000" />);

describe('formulaire de contact de l’accueil : ce qui est affiché', () => {
  it('trois champs étiquetés et une case : nom, WhatsApp ou e-mail, message, consentement', () => {
    for (const label of [HOME_CONTACT.nameLabel, HOME_CONTACT.contactLabel, HOME_CONTACT.messageLabel]) expect(html).toContain(`>${label}</label>`);
    expect(html).toContain(HOME_CONTACT.consent);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('<textarea');
  });

  it('chaque champ est relié à son étiquette (for / id)', () => {
    const ids = [...html.matchAll(/<label[^>]*for="([^"]+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThanOrEqual(4);
    for (const id of ids) expect(html).toContain(`id="${id}"`);
  });

  it('aucun sélecteur de sujet, aucun champ de référence : le formulaire reste minimal', () => {
    expect(html).not.toContain('<select');
    expect(html).not.toContain('orderReference');
    expect(html).not.toContain('type="radio"');
  });

  it('saisie assistée : nom et contact reconnus par le navigateur, longueurs bornées comme au serveur', () => {
    expect(html).toContain('autoComplete="name"');
    expect(html).toContain('autoComplete="tel"');
    expect(html).toContain(`maxLength="${CONTACT_LIMITS.name}"`);
    expect(html).toContain(`maxLength="${CONTACT_LIMITS.message}"`);
  });
});

describe('formulaire de contact de l’accueil : sécurité côté navigateur', () => {
  it('méthode POST et bouton grisé avant le démarrage du script : Entrée ne peut jamais envoyer le message dans l’adresse (GET)', () => {
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).not.toMatch(/<form[^>]*method="get"/i);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it('champ piège : hors du parcours clavier, caché aux lecteurs d’écran, vide, jamais en display:none', () => {
    // Nom neutre « cf-extra-note » (et non plus « companyFax » : le remplissage automatique du navigateur le remplissait, et le message était pris pour un robot).
    expect(html).toMatch(/aria-hidden="true"[^>]*><label[^>]*>Ne pas remplir<\/label><input[^>]*name="cf-extra-note"[^>]*tabindex="-1"/i);
    expect(html).toMatch(/name="cf-extra-note"[^>]*value=""/);
    expect(html).not.toMatch(/companyFax|fax/i);
    expect(html).toMatch(/data-1p-ignore="true"/);
    const css = readFileSync(path.resolve(__dirname, '../../src/styles/contact-minimal.css'), 'utf-8');
    const trap = /\.cx \.cx__trap \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(trap).toContain('left: -10000px');
    expect(trap).not.toContain('display: none');
  });

  it('aucune coordonnée en dur : champs vides au départ, le lien WhatsApp des réglages n’apparaît qu’avec un message d’échec', () => {
    expect(html).not.toContain('mailto:');
    expect(html).not.toContain('wa.me');
    expect(html).not.toMatch(/value="[^"]+"/); // aucun champ prérempli
  });

  it('sans JavaScript : une phrase renvoie vers WhatsApp au lieu d’un bouton qui ne fait rien', () => {
    expect(html).toContain(HOME_CONTACT.noScript);
  });
});

describe('formulaire de contact de l’accueil : style', () => {
  const css = readFileSync(path.resolve(__dirname, '../../src/styles/contact-minimal.css'), 'utf-8');

  it('tout est préfixé .cx : aucun autre élément du site n’est touché', () => {
    const selectors = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((block) => block.split('{')[0]?.trim() ?? '')
      .filter((selector) => selector && !selector.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) for (const part of selector.split(',')) expect(part.trim()).toMatch(/^\.cx/);
  });

  it('saisie en 16 px : iPhone ne zoome pas la page au toucher', () => {
    const input = /\.cx \.cx__input \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(input).toMatch(/font-size:\s*1rem/);
  });

  it('le focus clavier reste visible (filet or épaissi), même quand le contour du navigateur est remplacé', () => {
    const focus = /\.cx \.cx__input:focus-visible \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(focus).toContain('box-shadow');
    expect(focus).toContain('border-bottom-color');
  });
});

describe('bloc Contact de l’accueil', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const load = async (enabled: boolean) => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_CONTACT_FORM_ENABLED', enabled ? '1' : '0');
    return (await import('@/components/landing/FinalCta')).FinalCta;
  };

  it('le formulaire est dans la section #contact de l’accueil, avec le lien WhatsApp à côté', async () => {
    const FinalCta = await load(true);
    const block = renderToStaticMarkup(<FinalCta whatsappHref="https://wa.me/2250700000000" reservationOpen />);
    expect(block).toContain('id="contact"');
    expect(block).toContain('class="cx"');
    expect(block).toContain(HOME_CONTACT.submit);
    expect(block).toContain('https://wa.me/2250700000000');
    expect(block).toContain('href="/collection"');
  });

  it('interrupteur à 0 : le formulaire disparaît, la section garde son texte et WhatsApp', async () => {
    const FinalCta = await load(false);
    const block = renderToStaticMarkup(<FinalCta whatsappHref="https://wa.me/2250700000000" reservationOpen={false} />);
    expect(block).not.toContain('class="cx"');
    expect(block).toContain('id="contact"');
    expect(block).toContain('https://wa.me/2250700000000');
  });
});
