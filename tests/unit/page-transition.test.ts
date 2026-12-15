import { describe, expect, it } from 'vitest';
import { CLOSE_MENU_EVENT, TIMING, shouldIntercept } from '@/components/shop/PageTransition';
import { LOADER_EXIT_EVENT } from '@/lib/shop/loader';

const HERE = 'https://crochetfantaisie.com/collection';

function click(href: string, over: Partial<{ button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }> = {}, anchorAttrs: Record<string, string> = {}) {
  const anchor = {
    href: new URL(href, HERE).href,
    target: anchorAttrs.target ?? '',
    hasAttribute: (name: string) => name in anchorAttrs,
  };
  return { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, target: { closest: () => anchor }, ...over } as unknown as MouseEvent;
}

describe('transition de page (transition_deux.html)', () => {
  it('reprend les réglages du fichier : 1,65 s, décalage 0,14 s, traits de 850 puis 200', () => {
    expect(TIMING).toMatchObject({ duration: 1.65, stagger: 0.14, strokeCovered: 850, strokeRevealed: 200 });
  });

  it('intercepte un clic simple vers une autre page du site', () => {
    expect(shouldIntercept(click('/photographes'), HERE)).not.toBeNull();
    expect(shouldIntercept(click('https://crochetfantaisie.com/robe/aya?x=1#avis'), HERE)).not.toBeNull();
  });

  it('laisse au navigateur : même page, ancre, modal, autre site, nouvel onglet, téléchargement, data-no-transition', () => {
    expect(shouldIntercept(click('/collection#menu'), HERE)).toBeNull();
    expect(shouldIntercept(click('/collection?tri=prix'), HERE)).toBeNull();
    expect(shouldIntercept(click('https://instagram.com/crochet'), HERE)).toBeNull();
    expect(shouldIntercept(click('/photographes', {}, { target: '_blank' }), HERE)).toBeNull();
    expect(shouldIntercept(click('/doc.pdf', {}, { download: '' }), HERE)).toBeNull();
    expect(shouldIntercept(click('/photographes', {}, { 'data-no-transition': '' }), HERE)).toBeNull();
  });

  it('laisse au navigateur ctrl/cmd/maj/alt + clic, le clic droit et un clic déjà traité', () => {
    for (const over of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 2 }, { defaultPrevented: true }]) {
      expect(shouldIntercept(click('/photographes', over), HERE)).toBeNull();
    }
  });

  it('prévient le menu mobile avant de recouvrir l’écran', () => {
    expect(CLOSE_MENU_EVENT).toBe('cf:close-menu');
  });

  it('ouverture du site : attend la sortie du loader, avec un filet de sécurité plus long que celui du loader (8 s)', () => {
    expect(LOADER_EXIT_EVENT).toBe('cf:loader-exit');
    expect(TIMING.openingWaitMs).toBeGreaterThan(8000);
  });
});
