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
