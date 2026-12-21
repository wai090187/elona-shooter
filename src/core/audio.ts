import { SKILL_UNLOCK_LEVELS } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { EventBus } from '../shared/event_bus';
import type { ProjectileKind } from '../shared/types';
import { GUNNER_AUDIO_FILES, type PaladinSynthKind, type SynthShotKind } from './audio/audio_assets';
import { AudioClipBank } from './audio/audio_clips';
import { playBowDrawSynth, playCelebrationSynth, playHitSynth, playMapVictorySynth, playPaladinSynth, playShotSynth } from './audio/audio_synth';
import { collectConfiguredCustomAudioIds, resolveSkillAudioPlayback } from './audio/skill_audio_resolver';

export class AudioEngine {
  private readonly clips = new AudioClipBank();
  private unsubscribers: Array<() => void> = [];
  private lastCelebrationAt = 0;

  constructor(bus: EventBus) {
    this.clips.preloadCustomAudioIds(collectConfiguredCustomAudioIds());
    this.unsubscribers.push(
      bus.on('player:bow_draw', () => this.playBowDraw()),
      bus.on('player:projectile_spawned', (payload) => this.playSkillAudio(payload.projectileType)),
      bus.on('player:melee_attack', (payload) => {
        if (!payload.suppressAudio) this.playSkillAudio(payload.kind);
      }),
      bus.on('player:paladin_audio', ({ sound }) => this.playPaladinSound(sound)),
      bus.on('monk:support_cast', (payload) => this.playSkillAudio(payload.skill)),
      bus.on('player:reloading', () => this.clips.playClip(GUNNER_AUDIO_FILES.gunReload, 0.5, 160)),
      bus.on('combat:explosion', ({ kind }) => this.playExplosion(kind)),
      bus.on('combat:projectile_hit', () => this.playHit()),
      bus.on('player:leveled_up', ({ level, previousLevel }) => {
        const prev = previousLevel ?? level - 1;
        this.playCelebrationSound(SKILL_UNLOCK_LEVELS.some((lv) => lv > prev && lv <= level) ? 'tier_unlock' : 'level_up');
      }),
      bus.on('squad:hero_unlocked', () => this.playCelebrationSound('tier_unlock')),
      bus.on('level:map_cleared', () => this.playMapVictorySound()),
      bus.on('settings:updated', () => this.clips.preloadCustomAudioIds(collectConfiguredCustomAudioIds()))
    );
  }

  setMuted(muted: boolean): void { this.clips.setMuted(muted); }
  isMuted(): boolean { return this.clips.isMuted(); }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.clips.dispose();
  }

  private playExplosion(kind: 'fire' | 'bazooka' | 'grenade'): void { if (kind === 'grenade') this.clips.playClip(GUNNER_AUDIO_FILES.explosion, 0.52, 120); }
  private playBowDraw(): void { const ctx = this.clips.ensureContext(); if (ctx) playBowDrawSynth(ctx); }

  private playSkillAudio(kind: ProjectileKind): void {
    const resolved = resolveSkillAudioPlayback(kind);
    if (resolved.volumeMultiplier <= 0) return;

    if (resolved.customAudioId) {
      this.clips.playCustomClip(
        resolved.customAudioId,
        resolved.effectiveVolume,
        resolved.defaultSpec.debounceMs,
        resolved.trimStartSec,
        resolved.trimEndSec
      );
      return;
    }

    const hasTrim =
      typeof resolved.trimStartSec === 'number' || typeof resolved.trimEndSec === 'number';
    if (kind === 'bullet' && runtimeConfig.gunner.attackCooldown < 0.2 && !hasTrim) {
      this.clips.playMachineGun(0.42 * resolved.volumeMultiplier);
      return;
    }
    if (kind === 'bullet') {
      this.clips.stopActiveMachineGun();
    }

    if (resolved.defaultSpec.url) {
      this.clips.playClip(
        resolved.defaultSpec.url,
        resolved.effectiveVolume,
        resolved.defaultSpec.debounceMs,
        resolved.trimStartSec,
        resolved.trimEndSec
      );
      return;
    }

    const ctx = this.clips.ensureContext();
    if (!ctx) return;
    if (
      kind === 'pala_normal' ||
      kind === 'pala_earth_wave' ||
      kind === 'pala_shield' ||
      kind === 'pala_shield_bash' ||
      kind === 'pala_immortal'
    ) {
      playPaladinSynth(ctx, kind, resolved.volumeMultiplier);
      return;
    }
    if (kind === 'fire_phoenix' || kind === 'mage_bolt') {
      playShotSynth(ctx, kind as SynthShotKind, resolved.volumeMultiplier);
    }
  }

  private playPaladinSound(sound: PaladinSynthKind): void {
    const baseKind: ProjectileKind =
      sound === 'pala_holy_jump_takeoff' || sound === 'pala_holy_jump_land'
        ? 'pala_holy_jump'
        : sound;
    const resolved = resolveSkillAudioPlayback(baseKind);
    if (resolved.volumeMultiplier <= 0) return;

    if (resolved.customAudioId) {
      if (sound === 'pala_holy_jump_land') return;
      this.clips.playCustomClip(
        resolved.customAudioId,
        resolved.effectiveVolume,
        resolved.defaultSpec.debounceMs,
        resolved.trimStartSec,
        resolved.trimEndSec
      );
      return;
    }

    const ctx = this.clips.ensureContext();
    if (ctx) playPaladinSynth(ctx, sound, resolved.volumeMultiplier);
  }

  private playHit(): void { const ctx = this.clips.ensureContext(); if (ctx) playHitSynth(ctx); }

  playCelebrationSound(kind: 'level_up' | 'tier_unlock'): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastCelebrationAt < 90) return;
    const ctx = this.clips.ensureContext();
    if (!ctx) return;
    this.lastCelebrationAt = now;
    playCelebrationSynth(ctx, kind);
  }

  playMapVictorySound(): void {
    const cfg = runtimeConfig.castle?.victoryAudio;
    const volMult = Math.max(0, Math.min(200, cfg?.volumePercent ?? 100)) / 100;
    if (volMult <= 0) return;
    if (cfg?.customAudioId) {
      this.clips.playCustomClip(cfg.customAudioId, Math.max(0, Math.min(2, 0.75 * volMult)), 200, cfg.trimStartSec, cfg.trimEndSec);
      return;
    }
    const ctx = this.clips.ensureContext();
    if (ctx) playMapVictorySynth(ctx, volMult);
  }
}
