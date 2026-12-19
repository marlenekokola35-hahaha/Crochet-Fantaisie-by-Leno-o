import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LOADER_DONE_EVENT, LOADER_WAIT_LIMIT_MS, isLoaderPending, whenLoaderDone, type LoaderWatcher } from '@/lib/shop/loader';

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');

/** Faux navigateur : le signal de fin et le minuteur de secours sont déclenchés à la main. */
function fakeWatcher(pending: boolean) {
  let onDone: (() => void) | null = null;
  let onTimeout: (() => void) | null = null;
  const removed = { listen: 0, timer: 0 };
  const watcher: LoaderWatcher = {
    isPending: () => pending,
    listen: (handler) => {
      onDone = handler;
      return () => {
        removed.listen += 1;
      };
    },
    later: (handler) => {
      onTimeout = handler;
      return () => {
        removed.timer += 1;
      };
    },
  };
  return { watcher, removed, done: () => onDone?.(), timeout: () => onTimeout?.() };
}

describe('le son attend la fin du loader (19 déc. 2026)', () => {
  describe('isLoaderPending', () => {
    it('première visite de la session : le loader joue', () => {
      expect(isLoaderPending({ skipClass: false, seen: false, reducedMotion: false })).toBe(true);
    });

    it.each([
      ['déjà vu dans la session (script en ligne)', { skipClass: true, seen: false, reducedMotion: false }],
      ['déjà vu (clé de session posée à la fin du loader)', { skipClass: false, seen: true, reducedMotion: false }],
      ['« Réduire les animations » : pas de loader', { skipClass: false, seen: false, reducedMotion: true }],
    ])('%s : il ne joue plus', (_label, state) => {
      expect(isLoaderPending(state)).toBe(false);
    });
  });

  describe('whenLoaderDone', () => {
    it('sans loader : la fonction est appelée tout de suite, rien n’est écouté', () => {
      const { watcher, removed } = fakeWatcher(false);
      const callback = vi.fn();
      whenLoaderDone(callback, watcher);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(removed).toEqual({ listen: 0, timer: 0 });
    });

    it('pendant le loader : rien ne démarre avant le signal de fin, puis une seule fois', () => {
      const { watcher, done } = fakeWatcher(true);
      const callback = vi.fn();
      whenLoaderDone(callback, watcher);
      expect(callback).not.toHaveBeenCalled();
      done();
      expect(callback).toHaveBeenCalledTimes(1);
      done();
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('à la fin : l’écoute et le minuteur de secours sont retirés', () => {
      const { watcher, removed, done } = fakeWatcher(true);
      whenLoaderDone(vi.fn(), watcher);
      done();
      expect(removed).toEqual({ listen: 1, timer: 1 });
    });

    it('signal perdu : le minuteur de secours démarre le son (une seule fois, même si le signal arrive ensuite)', () => {
      const { watcher, done, timeout } = fakeWatcher(true);
      const callback = vi.fn();
      whenLoaderDone(callback, watcher);
      timeout();
      expect(callback).toHaveBeenCalledTimes(1);
      done();
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('annulée (le composant se retire) : le signal ne déclenche plus rien', () => {
      const { watcher, removed, done } = fakeWatcher(true);
      const callback = vi.fn();
      const cancel = whenLoaderDone(callback, watcher);
      cancel();
      done();
      expect(callback).not.toHaveBeenCalled();
      expect(removed).toEqual({ listen: 1, timer: 1 });
    });

    it('le filet de sécurité dépasse la durée du loader (≈ 4 s) mais reste sous le retrait automatique de l’écran de secours (8 s) + marge', () => {
      expect(LOADER_WAIT_LIMIT_MS).toBeGreaterThan(8000);
      expect(LOADER_WAIT_LIMIT_MS).toBeLessThanOrEqual(10000);
    });
  });

  describe('branchement', () => {
    it('le loader lance le signal de fin quand il a disparu (dans `finish`, après avoir retiré l’écran)', () => {
      const code = read('src/components/shop/FirstLoadLoader.tsx');
      const finish = code.slice(code.indexOf('const finish = () => {'), code.indexOf('const context = gsap.context'));
      expect(finish).toContain("root.style.display = 'none'");
      expect(finish).toContain('new CustomEvent(LOADER_DONE_EVENT)');
      expect(finish.indexOf("root.style.display = 'none'")).toBeLessThan(finish.indexOf('LOADER_DONE_EVENT'));
      expect(LOADER_DONE_EVENT).toBe('cf:loader-done');
    });

    it('la musique d’un visiteur qui avait activé le son démarre dans `whenLoaderDone`, jamais directement au chargement', () => {
      const code = read('src/components/shop/SoundToggle.tsx');
      expect(code).toContain("import { whenLoaderDone } from '@/lib/shop/loader'");
      const effect = code.slice(code.indexOf('useEffect(() => {'));
      // Le choix mémorisé met seulement le bouton à jour ; l'appel à start() est dans la fonction passée à whenLoaderDone.
      const savedBlock = effect.slice(effect.indexOf("if (saved === 'on') {"), effect.indexOf('cleanups.push('));
      expect(savedBlock).not.toContain('start()');
      const waiting = effect.slice(effect.indexOf('whenLoaderDone('), effect.indexOf('const onVisibility'));
      expect(waiting).toContain('void start()');
    });

    it('au retour dans l’onglet, la musique ne repart pas tant que le loader n’est pas fini', () => {
      const code = read('src/components/shop/SoundToggle.tsx');
      expect(code).toMatch(/else if \(loaderDoneRef\.current\) void start\(\)/);
    });
  });
});
