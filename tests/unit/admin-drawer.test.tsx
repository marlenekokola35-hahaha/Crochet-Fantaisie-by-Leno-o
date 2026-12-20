import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin', useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

import { AdminMobileMenu } from '@/components/admin/AdminMobileMenu';
import { AdminAccount } from '@/app/admin/(protege)/AdminAccount';

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');
const css = read('src/styles/admin.css');
const tokens = read('src/styles/tokens.css');
/** Dernière règle écrite pour ce sélecteur (les règles de l'admin tiennent sur une ligne). */
const rule = (selector: string) => {
  const found = css.split('\n').filter((line) => line.trim().startsWith(`${selector} {`)).pop();
  if (!found) throw new Error(`Règle introuvable : ${selector}`);
  return found;
};

describe('tiroir du compte de l’admin : le même que le menu de la landing (19 déc. 2026)', () => {
  const drawer = (isOwner: boolean) => renderToStaticMarkup(<AdminAccount name="Leno'o" isOwner={isOwner} variant="drawer" />);

  it('liens numérotés comme le menu de la landing : 01/, 02/, 03/, 04/ pour la propriétaire (« Paramètres » en dernier)', () => {
    const html = drawer(true);
    for (const [number, label] of [['01/', 'Voir la boutique'], ['02/', 'Export des commandes'], ['03/', 'Données clients'], ['04/', 'Paramètres']]) {
      expect(html).toContain(number);
      expect(html).toContain(label);
    }
    expect(html.indexOf('01/')).toBeLessThan(html.indexOf('04/'));
    expect(html).toContain('href="/admin/parametres"');
  });

  it('le lien « Mot de passe » a quitté le tiroir de la propriétaire (c’est un onglet des Paramètres), dans les deux présentations', () => {
    expect(drawer(true)).not.toContain('Mot de passe');
    expect(renderToStaticMarkup(<AdminAccount name="Leno'o" isOwner />)).not.toContain('Mot de passe');
    expect(renderToStaticMarkup(<AdminAccount name="Leno'o" isOwner />)).toContain('href="/admin/parametres"');
  });

  it('l’équipe n’a que ses deux liens, numérotés 01/ et 02/ (rien de caché derrière un numéro manquant) ; sans accès aux Paramètres, elle garde « Mot de passe »', () => {
    const html = drawer(false);
    expect(html).toContain('Voir la boutique');
    expect(html).toContain('Mot de passe');
    expect(html).not.toContain('Paramètres');
    expect(html).not.toContain('Export des commandes');
    expect(html).not.toContain('Données clients');
    expect(html).toContain('02/');
    expect(html).not.toContain('03/');
    expect(html).toContain('Équipe');
  });

  it('« Voir la boutique » s’ouvre dans un autre onglet et le dit aux lecteurs d’écran', () => {
    const html = drawer(true);
    expect(html).toMatch(/<a[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>/);
    expect(html).toContain('(s’ouvre dans un nouvel onglet)');
  });

  it('le nom et le rôle sont écrits ; la déconnexion n’est pas dans cette variante (elle est dans le pied du tiroir)', () => {
    const html = drawer(true);
    expect(html).toContain('Leno&#x27;o');
    expect(html).toContain('Propriétaire');
    expect(html).not.toContain('Se déconnecter');
    expect(renderToStaticMarkup(<AdminAccount name="Leno'o" isOwner />)).toContain('Se déconnecter');
  });

  const menu = renderToStaticMarkup(
    <AdminMobileMenu initial="L" foot={<button className="btn btn-quiet">Se déconnecter</button>}>
      <p>CONTENU</p>
    </AdminMobileMenu>,
  );

  it('le logo remplace le titre « Mon compte » : plus aucun titre texte, le logo mène au tableau de bord', () => {
    expect(menu).not.toContain('admin-sheet-title');
    expect(menu).not.toMatch(/<p[^>]*>Mon compte<\/p>/);
    expect(menu).toContain('src="/brand/logo-mark-transparent.png"');
    expect(menu).toMatch(/<a[^>]*class="admin-drawer-logo"[^>]*href="\/admin"|<a[^>]*href="\/admin"[^>]*class="admin-drawer-logo"/);
  });

  it('même structure que le menu de la landing : deux panneaux, barre (logo + croix), corps, pied avec la mention de droits', () => {
    expect(menu).toContain('admin-drawer-panel-top');
    expect(menu).toContain('admin-drawer-panel-bottom');
    expect(menu).toContain('aria-label="Fermer le menu"');
    expect(menu).toContain('CONTENU');
    expect(menu).toContain('Se déconnecter');
    expect(menu).toMatch(/© \d{4} by Leno’o\. Tous droits réservés\./);
    expect(menu.indexOf('CONTENU')).toBeLessThan(menu.indexOf('Se déconnecter'));
  });

  it('le bouton rond de l’en-tête et le <dialog> natif (focus piégé, Échap) sont conservés', () => {
    expect(menu).toContain('class="admin-account-btn"');
    expect(menu).toContain('<dialog');
    expect(menu).toContain('aria-label="Menu du compte"');
  });

  it('l’ancien rideau beige (terracotta et or) n’existe plus dans les styles ni dans le composant', () => {
    expect(css).not.toContain('admin-sheet');
    expect(read('src/components/admin/AdminMobileMenu.tsx')).not.toContain('admin-sheet');
  });

  it('couleurs de la charte : panneaux verts, liens ivoire, numéros et survol en or champagne', () => {
    expect(rule('.admin-root .admin-drawer-panel')).toContain('background: var(--color-green)');
    expect(rule('.admin-root .admin-drawer-link')).toContain('color: var(--color-ivory)');
    expect(rule('.admin-root .admin-drawer-link')).toContain('text-transform: uppercase');
    expect(rule('.admin-root .admin-drawer-link')).toContain('font-family: var(--font-title)');
    expect(rule('.admin-root .admin-drawer-num')).toContain('color: var(--color-gold)');
    expect(css).toContain('.admin-root .admin-drawer-link:hover');
  });

  it('même mouvement que la landing : les durées et la vitesse de fermeture sont celles de MobileMenu', () => {
    const landing = read('src/components/shop/MobileMenu.tsx');
    const admin = read('src/components/admin/AdminMobileMenu.tsx');
    for (const part of ['duration: 0.85, ease: \'power4.inOut\', stagger: 0.05', 'duration: 0.8, ease: \'power3.out\', stagger: 0.07', 'duration: 0.6, ease: \'power2.out\'', 'const CLOSE_SPEED = 1.8']) {
      expect(landing).toContain(part);
      expect(admin).toContain(part);
    }
  });

  it('« Réduire les animations » : le tiroir s’ouvre et se ferme sans mouvement', () => {
    const admin = read('src/components/admin/AdminMobileMenu.tsx');
    expect(admin).toContain('prefersReducedMotion()');
    expect(admin).toContain('tl?.progress(1)');
  });

  it('la page ne défile pas derrière le tiroir ouvert', () => {
    expect(css).toContain('html:has(.admin-drawer[open]) { overflow: hidden; }');
  });
});

describe('barre de navigation du bas (téléphone) : les noms et icônes ne se confondent plus avec le fond', () => {
  /** Résout `var(--color-xxx)` jusqu'à une valeur hexadécimale, avec les définitions de tokens.css. */
  const resolve = (value: string): string => {
    const name = /var\((--[\w-]+)\)/.exec(value)?.[1];
    if (!name) return value.trim();
    const definition = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1];
    if (!definition) throw new Error(`Variable introuvable : ${name}`);
    return resolve(definition);
  };
  const property = (line: string, name: string) => new RegExp(`(?:^|[\\s{;])${name}:\\s*([^;}]+)`).exec(line)?.[1]?.trim() ?? '';
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  const button = rule('.admin-root .admin-nav-groups button');
  // La barre a deux règles (une dans la requête « petit téléphone », qui ne change que la hauteur) : on prend celle qui donne le fond.
  const bar = css.split('\n').find((line) => line.trim().startsWith('.admin-root .admin-nav-tabs {') && line.includes('background:'));
  if (!bar) throw new Error('Règle de fond de la barre introuvable');

  it('le bouton d’un groupe n’hérite plus de la couleur du texte de la page (vert foncé, comme la barre) : il a sa couleur', () => {
    expect(property(button, 'color')).not.toBe('inherit');
    expect(property(button, 'color')).toBe('var(--color-beige)');
  });

  it('le texte et l’icône d’un groupe ont au moins 4,5:1 de contraste avec le fond de la barre (le même que celui des liens)', () => {
    const text = resolve(property(button, 'color'));
    const background = resolve(property(bar, 'background'));
    expect(text).not.toBe(background);
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    // Les liens des écrans ouverts au-dessus ont la même couleur : toute la barre est cohérente.
    const links = css.split('\n').find((line) => line.trim().startsWith('.admin-root .admin-nav-tabs a {') && line.includes('color:'));
    expect(links).toContain('color: var(--color-beige)');
  });

  it('le groupe courant ou ouvert reste en beige avec un texte foncé, lisible aussi', () => {
    const line = css.split('\n').find((l) => l.includes(".admin-nav-groups button[data-current='true']"))!;
    const text = resolve(property(line, 'color'));
    const background = resolve(property(line, 'background'));
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});
