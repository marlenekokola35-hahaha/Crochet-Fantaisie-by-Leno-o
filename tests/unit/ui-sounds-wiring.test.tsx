import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SoundToggle } from '@/components/shop/SoundToggle';
import { SOUND_CHANGE_EVENT, SOUND_STORAGE_KEY, UI_SOUND_BUTTON_SELECTOR, UI_SOUND_MUTED_SELECTOR } from '@/lib/shop/sound';

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');

describe('sons de boutons et accordéons au survol — branchement', () => {
  it('montés dans la mise en page du site public, à côté du bouton du son', () => {
    const layout = read('src/app/(boutique)/layout.tsx');
    expect(layout).toContain('<UiSounds />');
    expect(layout).toContain('<HoverAccordions />');
    expect(layout).toContain('<SoundToggle />');
  });

  it('un seul réglage pour la musique et les petits sons : le bouton du son annonce son choix, et ne joue pas de tintement par-dessus', () => {
    const html = renderToStaticMarkup(<SoundToggle />);
    expect(html).toContain('data-no-ui-sound');
    const code = read('src/components/shop/SoundToggle.tsx');
    expect(code).toContain('announceSoundChange(next)');
    expect(code).toContain('SOUND_STORAGE_KEY');
    expect(SOUND_STORAGE_KEY).toBe('cf-sound');
    expect(SOUND_CHANGE_EVENT).toBe('cf-sound-change');
  });

  it('« tous les boutons » : boutons natifs, rôle bouton, champs d’envoi et liens en forme de bouton ; pas les titres d’accordéon', () => {
    expect(UI_SOUND_BUTTON_SELECTOR).toContain('button');
    expect(UI_SOUND_BUTTON_SELECTOR).toContain('[role="button"]');
    expect(UI_SOUND_BUTTON_SELECTOR).toContain('input[type="submit"]');
    expect(UI_SOUND_BUTTON_SELECTOR).toContain('a[class*="btn"]');
    expect(UI_SOUND_BUTTON_SELECTOR).not.toContain('summary');
    expect(UI_SOUND_MUTED_SELECTOR).toContain(':disabled');
    expect(UI_SOUND_MUTED_SELECTOR).toContain('[data-no-ui-sound]');
  });

  it('les accordéons du site sont des <details> natifs : ouverture au survol et son couvrent la FAQ de l’accueil et celle des pages', () => {
    expect(read('src/components/landing/FaqExtract.tsx')).toContain('<details');
    expect(read('src/components/content/ContentParts.tsx')).toContain('<details');
  });

  it('le choix du son est annoncé sur la page des cookies', () => {
    const cookies = read('src/content/cookies.ts');
    expect(cookies).toContain('SOUND_STORAGE_KEY');
    expect(cookies).toContain('Votre choix du son');
  });

  it('au toucher et au clavier, rien ne change : l’ouverture au survol n’écoute que la souris et ne retient pas les appuis clavier', () => {
    const code = read('src/components/shop/HoverAccordions.tsx');
    expect(code).toContain("(hover: hover) and (pointer: fine)");
    expect(code).toContain("event.pointerType !== 'mouse'");
    expect(code).toContain('event.detail === 0');
  });

  it('le bouton du son est une icône seule : aucun libellé écrit, le nom reste dans l’infobulle et pour les lecteurs d’écran', () => {
    const html = renderToStaticMarkup(<SoundToggle />);
    expect(html).toContain('aria-label="Activer le son"');
    expect(html).toContain('title="Activer le son"');
    expect(html).toContain('<svg');
    expect(html).not.toContain('sound-toggle__label');
    expect(html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim()).toBe(''); // aucun texte visible dans le bouton
    expect(read('src/styles/sound.css')).not.toContain('sound-toggle__label');
  });
});

