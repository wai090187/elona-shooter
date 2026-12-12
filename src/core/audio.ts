import { runtimeConfig } from '../shared/runtime_config';
import type { EventBus } from '../shared/event_bus';
import type { ProjectileKind } from '../shared/types';
import { GUNNER_AUDIO_FILES } from './audio/audio_assets';
import { AudioClipBank } from './audio/audio_clips';
import { playBowDrawSynth, playHitSynth, playShotSynth, playSupportSynth } from './audio/audio_synth';

export class AudioEngine {
  private readonly clips = new AudioClipBank();
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.unsubscribers.push(
      bus.on('player:bow_draw', () => this.playBowDraw()),
      bus.on('player:projectile_spawned', (payload) => this.playShot(payload.projectileType)),
      bus.on('player:melee_attack', (payload) => this.playShot(payload.kind)),
      bus.on('monk:support_cast', (payload) => this.playSupport(payload.skill)),
      bus.on('player:reloading', () => this.clips.playClip(GUNNER_AUDIO_FILES.gunReload, 0.5, 160)),
      bus.on('combat:explosion', ({ kind }) => this.playExplosion(kind)),
      bus.on('combat:projectile_hit', () => this.playHit())
    );
  }

  setMuted(muted: boolean): void {
    this.clips.setMuted(muted);
  }

  isMuted(): boolean {
    return this.clips.isMuted();
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.clips.dispose();
  }

  private playExplosion(kind: 'fire' | 'bazooka' | 'grenade'): void {
    if (kind === 'grenade') {
      this.clips.playClip(GUNNER_AUDIO_FILES.explosion, 0.52, 120);
    }
  }

  private playBowDraw(): void {
    const ctx = this.clips.ensureContext();
    if (ctx) playBowDrawSynth(ctx);
  }

  private playShot(kind: ProjectileKind): void {
    if (kind === 'bullet') {
      if (runtimeConfig.gunner.attackCooldown >= 0.2) {
        this.clips.stopActiveMachineGun();
        this.clips.playClip(GUNNER_AUDIO_FILES.gunShotSingle, 0.5, 60);
      } else {
        this.clips.playMachineGun();
      }
      return;
    }
    if (kind === 'gun_pierce_small') {
      this.clips.playClip(GUNNER_AUDIO_FILES.gunShotEcho, 0.5, 90);
      return;
    }
    if (kind === 'bazooka_rocket') {
      this.clips.playClip(GUNNER_AUDIO_FILES.gunBazooka, 0.55, 110);
      return;
    }
    if (kind === 'shotgun_pellet') {
      this.clips.playClip(GUNNER_AUDIO_FILES.shotgun, 0.5, 90);
      return;
    }
    if (kind === 'grenade') {
      this.clips.playClip(GUNNER_AUDIO_FILES.grenadeLauncher, 0.5, 100);
      return;
    }

    const ctx = this.clips.ensureContext();
    if (ctx) playShotSynth(ctx, kind);
  }

  private playHit(): void {
    const ctx = this.clips.ensureContext();
    if (ctx) playHitSynth(ctx);
  }

  private playSupport(kind: ProjectileKind): void {
    const ctx = this.clips.ensureContext();
    if (ctx) playSupportSynth(ctx, kind as Parameters<typeof playSupportSynth>[1]);
  }
}
