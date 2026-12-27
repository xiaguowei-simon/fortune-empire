type SoundEffect =
  | 'dice'
  | 'step'
  | 'coin'
  | 'buy'
  | 'build'
  | 'auction'
  | 'card'
  | 'jail'
  | 'bankrupt'
  | 'victory';

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.12,
  delay = 0
): void {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSound(effect: SoundEffect): void {
  const ctx = getCtx();
  if (!ctx) return;

  switch (effect) {
    case 'dice':
      tone(ctx, 240, 0.05, 'square', 0.06, 0);
      tone(ctx, 320, 0.05, 'square', 0.06, 0.06);
      tone(ctx, 290, 0.06, 'square', 0.07, 0.12);
      tone(ctx, 410, 0.07, 'triangle', 0.08, 0.19);
      break;
    case 'step':
      tone(ctx, 520, 0.045, 'sine', 0.06, 0);
      break;
    case 'coin':
      tone(ctx, 880, 0.1, 'sine', 0.1, 0);
      tone(ctx, 1318, 0.18, 'sine', 0.11, 0.07);
      break;
    case 'buy':
      tone(ctx, 523, 0.09, 'triangle', 0.11, 0);
      tone(ctx, 659, 0.09, 'triangle', 0.11, 0.08);
      tone(ctx, 784, 0.18, 'triangle', 0.12, 0.16);
      break;
    case 'build':
      tone(ctx, 330, 0.08, 'triangle', 0.11, 0);
      tone(ctx, 440, 0.08, 'triangle', 0.11, 0.07);
      tone(ctx, 660, 0.16, 'triangle', 0.12, 0.14);
      break;
    case 'auction':
      tone(ctx, 210, 0.12, 'sawtooth', 0.08, 0);
      tone(ctx, 165, 0.18, 'triangle', 0.1, 0.1);
      break;
    case 'card':
      tone(ctx, 587, 0.07, 'sine', 0.09, 0);
      tone(ctx, 740, 0.11, 'sine', 0.09, 0.06);
      break;
    case 'jail':
      tone(ctx, 196, 0.16, 'sawtooth', 0.09, 0);
      tone(ctx, 147, 0.28, 'sawtooth', 0.1, 0.15);
      break;
    case 'bankrupt':
      tone(ctx, 311, 0.16, 'sawtooth', 0.09, 0);
      tone(ctx, 277, 0.16, 'sawtooth', 0.09, 0.16);
      tone(ctx, 233, 0.32, 'sawtooth', 0.1, 0.32);
      break;
    case 'victory':
      tone(ctx, 523, 0.12, 'triangle', 0.12, 0);
      tone(ctx, 659, 0.12, 'triangle', 0.12, 0.12);
      tone(ctx, 784, 0.12, 'triangle', 0.12, 0.24);
      tone(ctx, 1046, 0.35, 'triangle', 0.14, 0.36);
      break;
  }
}
