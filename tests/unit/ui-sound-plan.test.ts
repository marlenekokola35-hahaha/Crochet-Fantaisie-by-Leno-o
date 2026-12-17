import { describe, expect, it } from 'vitest';
import { MAX_ACTIVE_VOICES, MAX_SOUND_SECONDS, MAX_VOICE_GAIN, MIN_INTERVAL_MS, planLength, planUiSound, type UiSoundKind } from '@/lib/sound/ui-plan';

const KINDS: UiSoundKind[] = ['click', 'open', 'close', 'sent'];

describe('petits sons de l’interface — plan', () => {
  it.each(KINDS)('« %s » : notes valides, jamais fortes, jamais longues', (kind) => {
    const voices = planUiSound(kind);
    expect(voices.length).toBeGreaterThan(0);
    expect(voices.length).toBeLessThanOrEqual(MAX_ACTIVE_VOICES);
    for (const voice of voices) {
      expect(Number.isFinite(voice.freq)).toBe(true);
      expect(voice.freq).toBeGreaterThan(200);
      expect(voice.freq).toBeLessThan(8000);
      expect(voice.start).toBeGreaterThanOrEqual(0);
      expect(voice.duration).toBeGreaterThan(0);
      expect(voice.attack).toBeGreaterThan(0);
      expect(voice.attack).toBeLessThan(voice.duration);
      expect(voice.gain).toBeGreaterThan(0);
      expect(voice.gain).toBeLessThanOrEqual(MAX_VOICE_GAIN);
    }
    expect(planLength(voices)).toBeLessThanOrEqual(MAX_SOUND_SECONDS);
  });

  it('le volume total des notes jouées en même temps reste doux', () => {
    for (const kind of KINDS) {
      const voices = planUiSound(kind);
      const peak = Math.max(...voices.map((voice) => voices.filter((other) => other.start < voice.start + 0.02 && other.start + other.duration > voice.start).reduce((sum, other) => sum + other.gain, 0)));
      expect(peak).toBeLessThanOrEqual(0.15);
    }
  });

  it('les trois sons sont distincts : le clic est le plus court, l’ouverture monte, la fermeture retombe', () => {
    const click = planUiSound('click');
    const open = planUiSound('open');
    const close = planUiSound('close');
    expect(planLength(click)).toBeLessThan(planLength(open));
    const mainNotes = open.filter((voice) => voice.gain >= 0.04).sort((a, b) => a.start - b.start);
    expect(mainNotes[1]!.freq).toBeGreaterThan(mainNotes[0]!.freq);
    expect(close[0]!.glideTo).toBeLessThan(close[0]!.freq);
    expect(planLength(close)).toBeLessThan(planLength(open));
  });

  it('la variation décale la hauteur de ±2 % au plus, et une valeur absurde ne casse rien', () => {
    const base = planUiSound('click', 0)[0]!.freq;
    expect(planUiSound('click', 1)[0]!.freq / base).toBeCloseTo(1.02, 5);
    expect(planUiSound('click', -1)[0]!.freq / base).toBeCloseTo(0.98, 5);
    expect(planUiSound('click', 50)[0]!.freq / base).toBeCloseTo(1.02, 5);
    expect(planUiSound('click', Number.NaN)[0]!.freq).toBe(base);
  });

  it('une rafale de clics est freinée, l’ouverture et la fermeture encore plus', () => {
    expect(MIN_INTERVAL_MS.click).toBeGreaterThanOrEqual(30);
    expect(MIN_INTERVAL_MS.open).toBeGreaterThan(MIN_INTERVAL_MS.click);
    expect(MIN_INTERVAL_MS.close).toBeGreaterThan(MIN_INTERVAL_MS.click);
  });
});
