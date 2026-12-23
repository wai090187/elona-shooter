import { GUNNER_AUDIO_FILES } from './audio_assets';
import {
  decodeCustomAudioBuffer,
  playHtmlAudioFallback,
  preloadDefaultAudioClips,
} from './audio_clip_loader';
import { playAudioBufferSegment, startMachineGunBufferNode } from './audio_clip_playback';

export class AudioClipBank {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingKeys = new Set<string>();
  private pendingCustomIds = new Set<string>();
  private lastPlayedAt = new Map<string, number>();
  private activeMachineGunSource: AudioBufferSourceNode | null = null;
  private activeMachineGunGain: GainNode | null = null;
  private activeMachineGunEl: HTMLAudioElement | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopActiveMachineGun();
  }

  isMuted(): boolean {
    return this.muted;
  }

  ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      preloadDefaultAudioClips(this.ctx, this.bufferCache, this.loadingKeys);
      if (this.pendingCustomIds.size > 0) this.preloadCustomAudioIds(Array.from(this.pendingCustomIds));
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  preloadCustomAudioIds(ids: readonly string[]): void {
    for (const id of ids) {
      if (!id) continue;
      this.pendingCustomIds.add(id);
      if (this.ctx) void decodeCustomAudioBuffer(this.ctx, id, this.bufferCache, this.loadingKeys);
    }
  }

  stopActiveMachineGun(): void {
    if (this.activeMachineGunSource) {
      try {
        this.activeMachineGunSource.stop();
      } catch {
        // Ignore already stopped source
      }
      this.activeMachineGunSource = null;
      this.activeMachineGunGain = null;
    }
    if (this.activeMachineGunEl) {
      this.activeMachineGunEl.pause();
      this.activeMachineGunEl = null;
    }
  }

  playClip(url: string, volume = 0.48, debounceMs = 80, trimStartSec?: number, trimEndSec?: number): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    if (!this.canPlayDebounced(url, debounceMs)) return;
    const ctx = this.ensureContext();
    const cached = ctx ? this.bufferCache.get(url) : undefined;
    if (ctx && cached) {
      playAudioBufferSegment(ctx, cached, volume, trimStartSec, trimEndSec);
      return;
    }
    playHtmlAudioFallback(url, volume, trimStartSec, trimEndSec);
  }

  playCustomClip(customAudioId: string, volume = 0.65, debounceMs = 80, trimStartSec?: number, trimEndSec?: number): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    const cacheKey = `custom:${customAudioId}`;
    if (!this.canPlayDebounced(cacheKey, debounceMs)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) {
      playAudioBufferSegment(ctx, cached, volume, trimStartSec, trimEndSec);
      return;
    }
    void decodeCustomAudioBuffer(ctx, customAudioId, this.bufferCache, this.loadingKeys).then((decoded) => {
      if (decoded && !this.muted) playAudioBufferSegment(ctx, decoded, volume, trimStartSec, trimEndSec);
    });
  }

  playMachineGun(volume = 0.42): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    if (!this.canPlayDebounced(GUNNER_AUDIO_FILES.machineGun, 600)) return;
    const url = GUNNER_AUDIO_FILES.machineGun;
    const ctx = this.ensureContext();
    const cached = ctx ? this.bufferCache.get(url) : undefined;
    if (ctx && cached) {
      const next = startMachineGunBufferNode(ctx, cached, volume, this.activeMachineGunSource, this.activeMachineGunGain, (src) => {
        if (this.activeMachineGunSource === src) {
          this.activeMachineGunSource = null;
          this.activeMachineGunGain = null;
        }
      });
      this.activeMachineGunSource = next.source;
      this.activeMachineGunGain = next.gain;
      return;
    }
    if (typeof Audio !== 'undefined') {
      if (this.activeMachineGunEl) this.activeMachineGunEl.pause();
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      this.activeMachineGunEl = el;
      void el.play().catch(() => {});
    }
  }

  dispose(): void {
    this.stopActiveMachineGun();
    this.bufferCache.clear();
    this.loadingKeys.clear();
    this.lastPlayedAt.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private canPlayDebounced(key: string, debounceMs: number): boolean {
    if (debounceMs <= 0) return true;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < debounceMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }
}
