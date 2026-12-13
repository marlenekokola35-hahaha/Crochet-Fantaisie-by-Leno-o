import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FirstLoadLoader } from '@/components/shop/FirstLoadLoader';
import { LOADER_PHOTOS, LOADER_ROTATIONS, hasSeenIntro, markIntroSeen, skipScript, splitTitle } from '@/lib/shop/loader';
import { INTRO_SEEN_KEY } from '@/lib/shop/motion';

describe('loader de la première visite', () => {
  it('découpe le nom en mots puis en lettres (un mot ne se coupe jamais)', () => {
    expect(splitTitle('Crochet  Fantaisie')).toEqual([Array.from('Crochet'), Array.from('Fantaisie')]);
    expect(splitTitle('   ')).toEqual([]);
  });

  it('une inclinaison pour chaque carte, et les trois modèles en photo', () => {
    expect(LOADER_ROTATIONS).toHaveLength(6);
    expect(LOADER_PHOTOS).toHaveLength(3);
  });

  it('le script en ligne est du JavaScript valide, lit la bonne clé et ne casse jamais la page', () => {
    const script = skipScript();
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain(JSON.stringify(INTRO_SEEN_KEY));
    expect(script).toContain('cf-loader-skip');
    expect(script.startsWith('try{')).toBe(true);
    expect(script.endsWith('}catch(e){}')).toBe(true);
  });

  it('se souvient de la visite dans la session, et tolère un stockage indisponible', () => {
    const memory = new Map<string, string>();
    const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value) };
    expect(hasSeenIntro(storage)).toBe(false);
    markIntroSeen(storage);
    expect(hasSeenIntro(storage)).toBe(true);
    const broken = { getItem: () => { throw new Error('bloqué'); }, setItem: () => { throw new Error('bloqué'); } };
    expect(hasSeenIntro(broken)).toBe(false);
    expect(() => markIntroSeen(broken)).not.toThrow();
    expect(hasSeenIntro(null)).toBe(false);
  });

  it('est dans le HTML du serveur (pas de clignotement), caché des lecteurs d’écran, avec le logo et SANS le nom « Crochet Fantaisie » écrit en grand (13 déc. 2026)', () => {
    const html = renderToString(<FirstLoadLoader kicker="Robes à Bouaké" logoSrc="/brand/logo-crochet-640.webp" />);
    expect(html).toContain('class="cf-loader"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('/brand/logo-crochet-640.webp');
    expect(html).toContain('Robes à Bouaké');
    expect(html).not.toContain('cf-loader__char');
    expect(html).not.toContain('cf-loader__title');
    expect(html).not.toContain('Crochet');
    expect((html.match(/cf-loader__card /g) ?? []).length).toBe(LOADER_PHOTOS.length + 2);
    expect(html).toContain('.cf-loader{display:none!important}'); // sans JavaScript : jamais bloqué
  });
});
