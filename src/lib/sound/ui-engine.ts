// Lecteur des petits sons de l'interface (Web Audio). Les sons eux-mêmes sont décrits dans ui-plan.ts.
// - Rien ne sonne avant un geste du visiteur : le contexte audio ne démarre que dans un clic ou un toucher (obligatoire sur iPhone).
// - Un léger écho commun donne le côté « salon feutré » ; volume général bas.
// - Un onglet en arrière-plan ne joue rien. Sur iPhone, le commutateur silencieux coupe en général aussi ces sons.
import { MAX_ACTIVE_VOICES, MIN_INTERVAL_MS, planUiSound, type UiSoundKind } from './ui-plan';

const MASTER_VOLUME = 0.55;

let context: AudioContext | null = null;
let bus: GainNode | null = null;
let active = 0;
const lastPlayed: Partial<Record<UiSoundKind, number>> = {};

type AudioContextCtor = typeof AudioContext;
const contextClass = (): AudioContextCtor | null => {
  if (typeof window === 'undefined') return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ?? null;
};

function ensureContext(): AudioContext | null {
  if (context) return context;
  const Ctor = contextClass();
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  // Circuit : notes → bus → sortie, et bus → écho (retard court, un peu de retour, aigus adoucis) → sortie.
  bus = context.createGain();
  bus.gain.value = MASTER_VOLUME;
  bus.connect(context.destination);
  const delay = context.createDelay(0.5);
  delay.delayTime.value = 0.13;
  const feedback = context.createGain();
  feedback.gain.value = 0.22;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2800;
  const wet = context.createGain();
  wet.gain.value = 0.18;
  bus.connect(delay);
  delay.connect(tone);
  tone.connect(feedback);
  feedback.connect(delay);
  tone.connect(wet);
  wet.connect(context.destination);
  return context;
}

function schedule(ctx: AudioContext, kind: UiSoundKind): void {
  if (!bus) return;
  const begin = ctx.currentTime + 0.005;
  for (const voice of planUiSound(kind, Math.random() * 2 - 1)) {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = voice.type;
    const at = begin + voice.start;
    oscillator.frequency.setValueAtTime(voice.freq, at);
    if (voice.glideTo) oscillator.frequency.exponentialRampToValueAtTime(voice.glideTo, at + voice.duration);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.linearRampToValueAtTime(voice.gain, at + voice.attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + voice.duration);
    oscillator.connect(envelope);
    envelope.connect(bus);
    active += 1;
    oscillator.onended = () => {
      active -= 1;
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(at);
    oscillator.stop(at + voice.duration + 0.02);
  }
}

/**
 * Joue un petit son. À appeler DANS un geste du visiteur (clic, toucher) la première fois ; ensuite le contexte reste ouvert. Ne lève jamais :
 * au pire, rien ne sonne.
 */
export function playUiSound(kind: UiSoundKind): void {
  try {
    if (typeof document !== 'undefined' && document.hidden) return;
    const now = Date.now();
    if (now - (lastPlayed[kind] ?? 0) < MIN_INTERVAL_MS[kind]) return;
    if (active >= MAX_ACTIVE_VOICES) return;
    const ctx = ensureContext();
    if (!ctx) return;
    lastPlayed[kind] = now;
    if (ctx.state === 'running') {
      schedule(ctx, kind);
      return;
    }
    // Contexte endormi (premier son, ou retour d'un onglet en arrière-plan) : on le réveille, puis on joue si c'est encore d'actualité.
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running' && Date.now() - now < 400) schedule(ctx, kind);
      })
      .catch(() => {});
  } catch {
    /* un son raté ne doit jamais casser la page */
  }
}
