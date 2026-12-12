import { runtimeConfig } from '../shared/runtime_config';
import type { EventBus } from '../shared/event_bus';
import type { ProjectileKind } from '../shared/types';
import {
  ARCHER_AUDIO_FILES,
  GUNNER_AUDIO_FILES,
  MONK_AUDIO_FILES,
  SWORDMAN_AUDIO_FILES,
  type SynthShotKind,
} from './audio/audio_assets';
import { AudioClipBank } from './audio/audio_clips';
import { playBowDrawSynth, playHitSynth, playShotSynth } from './audio/audio_synth';

export class AudioEngine {
  private readonly clips = new AudioClipBank();
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.unsubscribers.push(
      bus.on('player:bow_draw', () => this.playBowDraw()),
      bus.on('player:projectile_spawned', (payload) => this.playShot(payload.projectileType)),
      bus.on('player:melee_attack', (payload) => {
        if (!payload.suppressAudio) {
          this.playShot(payload.kind);
        }
      }),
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

    if (kind === 'arrow') {
      this.clips.playClip(ARCHER_AUDIO_FILES.arrowShot, 0.5, 70);
      return;
    }
    if (kind === 'ice_pierce') {
      this.clips.playClip(ARCHER_AUDIO_FILES.arrowSkill1, 0.55, 100);
      return;
    }
    if (kind === 'ice_rain') {
      this.clips.playClip(ARCHER_AUDIO_FILES.arrowSkill2, 0.55, 120);
      return;
    }
    if (kind === 'wind_volley') {
      this.clips.playClip(ARCHER_AUDIO_FILES.arrowSkill4, 0.52, 140);
      return;
    }
    if (kind === 'light_beam') {
      this.clips.playClip(ARCHER_AUDIO_FILES.arrowSkill5, 0.58, 140);
      return;
    }

    if (kind === 'sword_slash') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordNormal, 0.52, 70);
      return;
    }
    if (kind === 'sword_fire') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordSkill1, 0.56, 100);
      return;
    }
    if (kind === 'sword_tornado') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordSkill2, 0.26, 100);
      return;
    }
    if (kind === 'sword_lightning') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordSkill3, 0.26, 100);
      return;
    }
    if (kind === 'sword_wave') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordSkill4, 0.22, 120);
      return;
    }
    if (kind === 'sword_pillar') {
      this.clips.playClip(SWORDMAN_AUDIO_FILES.swordSkill5, 0.6, 140);
      return;
    }

    if (kind === 'fire_phoenix' || kind === 'flamethrower_flame') {
      const ctx = this.clips.ensureContext();
      if (ctx) playShotSynth(ctx, kind as SynthShotKind);
    }
  }

  private playHit(): void {
    const ctx = this.clips.ensureContext();
    if (ctx) playHitSynth(ctx);
  }

  private playSupport(kind: ProjectileKind): void {
    if (kind === 'monk_heal_single') {
      this.clips.playClip(MONK_AUDIO_FILES.monkHealSingle, 0.85, 150);
      return;
    }
    if (kind === 'monk_shield_single') {
      this.clips.playClip(MONK_AUDIO_FILES.monkBuffShield, 0.5, 150);
      return;
    }
    if (kind === 'monk_buff_damage') {
      this.clips.playClip(MONK_AUDIO_FILES.monkBuffAtk, 0.55, 150);
      return;
    }
    if (kind === 'monk_heal_all') {
      this.clips.playClip(MONK_AUDIO_FILES.monkHealAll, 0.48, 150);
    }
  }
}
