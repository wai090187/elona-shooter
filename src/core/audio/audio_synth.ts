import {
  SYNTH_SHOT_FREQS,
  type PaladinSynthKind,
  type SynthShotKind,
} from './audio_assets';

export function playBowDrawSynth(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(290, now + 0.08);
  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

export function playShotSynth(ctx: AudioContext, kind: SynthShotKind, volumeScale = 1): void {
  if (volumeScale <= 0) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const [f0, f1, wave] = SYNTH_SHOT_FREQS[kind];
  osc.type = wave;
  osc.frequency.setValueAtTime(f0, now);
  osc.frequency.exponentialRampToValueAtTime(f1, now + 0.14);
  gain.gain.setValueAtTime(Math.min(0.4, 0.08 * volumeScale), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playPaladinSynth(ctx: AudioContext, kind: PaladinSynthKind, volumeScale = 1): void {
  if (volumeScale <= 0) return;
  const now = ctx.currentTime;
  const specs: Record<PaladinSynthKind, { f0: number; f1: number; dur: number; wave: OscillatorType; gain: number }> = {
    pala_normal: { f0: 240, f1: 78, dur: 0.14, wave: 'triangle', gain: 0.09 },
    pala_earth_wave: { f0: 135, f1: 48, dur: 0.3, wave: 'sawtooth', gain: 0.1 },
    pala_shield: { f0: 420, f1: 680, dur: 0.28, wave: 'sine', gain: 0.075 },
    pala_shield_bash: { f0: 210, f1: 62, dur: 0.19, wave: 'square', gain: 0.085 },
    pala_holy_jump_takeoff: { f0: 260, f1: 580, dur: 0.22, wave: 'triangle', gain: 0.07 },
    pala_holy_jump_land: { f0: 185, f1: 42, dur: 0.32, wave: 'sawtooth', gain: 0.11 },
    pala_immortal: { f0: 520, f1: 880, dur: 0.42, wave: 'sine', gain: 0.085 },
  };
  const s = specs[kind];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = s.wave;
  osc.frequency.setValueAtTime(s.f0, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, s.f1), now + s.dur);
  gain.gain.setValueAtTime(Math.min(0.45, s.gain * volumeScale), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + s.dur + 0.02);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + s.dur + 0.03);
}

export function playHitSynth(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.07);
  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function playCelebrationSynth(
  ctx: AudioContext,
  kind: 'level_up' | 'tier_unlock'
): void {
  const now = ctx.currentTime;
  const notes =
    kind === 'tier_unlock'
      ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51]
      : [523.25, 659.25, 783.99, 1046.5];
  const step = kind === 'tier_unlock' ? 0.068 : 0.065;
  const dur = kind === 'tier_unlock' ? 0.24 : 0.18;

  notes.forEach((freq, idx) => {
    const start = now + idx * step;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.11 : 0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  });
}

export function playMapVictorySynth(ctx: AudioContext, volumeScale = 1): void {
  if (volumeScale <= 0) return;
  const now = ctx.currentTime;
  const seq: Array<{ f: number; t: number; dur: number; g: number; w: OscillatorType }> = [
    { f: 392.0, t: 0.0, dur: 0.24, g: 0.09, w: 'triangle' },
    { f: 523.25, t: 0.12, dur: 0.26, g: 0.1, w: 'triangle' },
    { f: 659.25, t: 0.24, dur: 0.28, g: 0.11, w: 'triangle' },
    { f: 783.99, t: 0.36, dur: 0.36, g: 0.12, w: 'sawtooth' },
    { f: 523.25, t: 0.56, dur: 0.9, g: 0.075, w: 'triangle' },
    { f: 659.25, t: 0.56, dur: 0.9, g: 0.075, w: 'triangle' },
    { f: 783.99, t: 0.56, dur: 0.95, g: 0.085, w: 'sine' },
    { f: 1046.5, t: 0.56, dur: 1.05, g: 0.11, w: 'sine' },
  ];
  for (const n of seq) {
    const start = now + n.t;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.w;
    osc.frequency.setValueAtTime(n.f, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(Math.min(0.35, n.g * volumeScale), start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, start + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + n.dur + 0.04);
  }
}
