import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WriteSheet } from '@/components/shop/WriteSheet';

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('feuille « Écrire à Leno’o » — branchement', () => {
  it('montée dans la mise en page du site public, derrière son interrupteur, avec ses styles', () => {
    const layout = read('src/app/(boutique)/layout.tsx');
    expect(layout).toContain('{WRITE_SHEET_ENABLED && <WriteSheet />}');
    expect(layout).toContain("import '@/styles/write-sheet.css'");
    expect(layout).toContain("import '@/styles/contact-minimal.css'"); // les champs du formulaire d'accueil, disponibles sur toutes les pages
  });

  it('actif par défaut ; NEXT_PUBLIC_WRITE_SHEET_ENABLED=0 le retire (les boutons redeviennent des liens directs)', async () => {
    vi.stubEnv('NEXT_PUBLIC_WRITE_SHEET_ENABLED', undefined);
    expect((await import('@/lib/constants/features')).WRITE_SHEET_ENABLED).toBe(true);
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WRITE_SHEET_ENABLED', '0');
    expect((await import('@/lib/constants/features')).WRITE_SHEET_ENABLED).toBe(false);
  });

  it('au premier affichage la feuille est une fenêtre fermée et vide : rien n’est lu ni affiché avant un clic', () => {
    const html = renderToStaticMarkup(<WriteSheet />);
    expect(html).toMatch(/^<dialog[^>]*class="ws"/);
    expect(html).not.toContain('<form');
    expect(html).not.toContain(' open');
  });

  it('les liens qui doivent rester directs sont marqués : confirmations, mentions légales, liens de secours des formulaires', () => {
    for (const file of ['src/components/shop/ReservationConfirmation.tsx', 'src/components/shop/OrderConfirmation.tsx', 'src/components/shop/LegalDocument.tsx', 'src/components/shop/ContactForm.tsx', 'src/components/landing/LandingContactForm.tsx']) {
      expect(read(file), file).toContain('data-wa-direct');
    }
  });

  it('dans la feuille, les liens de secours vers WhatsApp restent directs (sinon ils rouvriraient la feuille)', () => {
    const code = read('src/components/shop/WriteSheet.tsx');
    expect(code.match(/data-wa-direct/g)?.length).toBeGreaterThanOrEqual(3);
    expect(code).toContain("link.closest('[data-wa-direct]') || dialogRef.current?.contains(link)");
  });

  it('un clic « pour ouvrir ailleurs » (Ctrl, Cmd, Maj, Alt, autre bouton) garde son comportement normal, et le comptage des clics continue', () => {
    const code = read('src/components/shop/WriteSheet.tsx');
    expect(code).toContain('event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey');
    expect(code).not.toMatch(/\.stopPropagation\(/);
  });

  it('l’envoi est limité à 8 s, et un échec garde l’accès à WhatsApp', () => {
    const code = read('src/components/shop/WriteSheet.tsx');
    expect(code).toContain('SEND_TIMEOUT_MS = 8_000');
    expect(code).toContain('copy.failedAction');
    expect(code).toContain('opened.directHref');
  });

  it('styles : pas d’ombre, animation seulement si les animations ne sont pas réduites, texte blanc sur le vert profond', () => {
    const css = read('src/styles/write-sheet.css');
    expect(css).not.toMatch(/box-shadow|text-shadow/);
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*$/, '');
    expect(outside).not.toMatch(/animation\s*:/);
    expect(css).toContain('background: #0c2014');
    expect(css).toContain('--ed-fg: #fff');
  });
});
