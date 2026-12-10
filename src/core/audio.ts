import type { EventBus } from '../shared/event_bus';
import type { ProjectileKind } from '../shared/types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.unsubscribers.push(
      bus.on('player:bow_draw', () => this.playBowDraw()),
      bus.on('player:projectile_spawned', (payload) => this.playShot(payload.projectileType)),
      bus.on('combat:projectile_hit', () => this.playHit())
    );
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playBowDraw(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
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

  private playShot(kind: ProjectileKind): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const freqMap: Record<ProjectileKind, [number, number, OscillatorType]> = {
      arrow: [540, 210, 'triangle'],
      ice_pierce: [780, 320, 'sine'],
      ice_rain: [920, 440, 'sine'],
      fire_phoenix: [340, 120, 'sawtooth'],
      wind_volley: [660, 390, 'triangle'],
      light_beam: [520, 880, 'sawtooth'],
      bullet: [760, 260, 'square'],
      gun_pierce_small: [1040, 380, 'sawtooth'],
      bazooka_rocket: [220, 90, 'sawtooth'],
      shotgun_pellet: [320, 110, 'square'],
      flamethrower_flame: [260, 180, 'sawtooth'],
      grenade: [380, 190, 'triangle'],
    };
    const [f0, f1, wave] = freqMap[kind];
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.07);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}
