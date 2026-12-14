import {
  ARCHER_AUDIO_FILES,
  GUNNER_AUDIO_FILES,
  MAGE_AUDIO_FILES,
  MONK_AUDIO_FILES,
  SWORDMAN_AUDIO_FILES,
} from './audio_assets';
import { loadCustomAudioClip } from './custom_audio_store';

function clampSegment(
  bufferDuration: number,
  trimStartSec?: number,
  trimEndSec?: number
): { offset: number; duration?: number } {
  const offset =
    typeof trimStartSec === 'number' && Number.isFinite(trimStartSec)
      ? Math.max(0, Math.min(Math.max(0, bufferDuration - 0.04), trimStartSec))
      : 0;
  if (typeof trimEndSec === 'number' && Number.isFinite(trimEndSec) && trimEndSec > offset) {
    const clampedEnd = Math.min(bufferDuration, trimEndSec);
    return { offset, duration: Math.max(0.04, clampedEnd - offset) };
  }
  return { offset, duration: offset > 0 ? Math.max(0.04, bufferDuration - offset) : undefined };
}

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
    if (muted) {
      this.stopActiveMachineGun();
    }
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
      this.preloadAllClips(this.ctx);
      if (this.pendingCustomIds.size > 0) {
        this.preloadCustomAudioIds(Array.from(this.pendingCustomIds));
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  preloadCustomAudioIds(ids: readonly string[]): void {
    for (const id of ids) {
      if (!id) continue;
      this.pendingCustomIds.add(id);
      if (this.ctx) {
        void this.ensureCustomBuffer(this.ctx, id);
      }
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

  playClip(
    url: string,
    volume = 0.48,
    debounceMs = 80,
    trimStartSec?: number,
    trimEndSec?: number
  ): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    if (!this.canPlayDebounced(url, debounceMs)) return;

    const ctx = this.ensureContext();
    const cached = ctx ? this.bufferCache.get(url) : undefined;
    if (ctx && cached) {
      this.playBufferSegment(ctx, cached, volume, trimStartSec, trimEndSec);
      return;
    }

    if (typeof Audio !== 'undefined') {
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      const offset = typeof trimStartSec === 'number' && trimStartSec > 0 ? trimStartSec : 0;
      const playEl = () => {
        if (offset > 0 && Number.isFinite(el.duration) && offset < el.duration) {
          el.currentTime = offset;
        }
        void el.play().catch(() => {
          // Ignore browser autoplay restrictions
        });
        if (typeof trimEndSec === 'number' && trimEndSec > offset) {
          window.setTimeout(() => {
            el.pause();
          }, Math.max(40, (trimEndSec - offset) * 1000));
        }
      };
      if (offset > 0) {
        el.addEventListener('loadedmetadata', playEl, { once: true });
      } else {
        playEl();
      }
    }
  }

  playCustomClip(
    customAudioId: string,
    volume = 0.65,
    debounceMs = 80,
    trimStartSec?: number,
    trimEndSec?: number
  ): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    const cacheKey = `custom:${customAudioId}`;
    if (!this.canPlayDebounced(cacheKey, debounceMs)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) {
      this.playBufferSegment(ctx, cached, volume, trimStartSec, trimEndSec);
      return;
    }

    void this.ensureCustomBuffer(ctx, customAudioId).then((decoded) => {
      if (decoded && !this.muted) {
        this.playBufferSegment(ctx, decoded, volume, trimStartSec, trimEndSec);
      }
    });
  }

  playMachineGun(volume = 0.42): void {
    if (this.muted || typeof window === 'undefined' || volume <= 0) return;
    if (!this.canPlayDebounced(GUNNER_AUDIO_FILES.machineGun, 600)) return;

    const url = GUNNER_AUDIO_FILES.machineGun;
    const ctx = this.ensureContext();
    const cached = ctx ? this.bufferCache.get(url) : undefined;
    if (ctx && cached) {
      const now = ctx.currentTime;
      if (this.activeMachineGunGain && this.activeMachineGunSource) {
        const prevSource = this.activeMachineGunSource;
        this.activeMachineGunGain.gain.cancelScheduledValues(now);
        this.activeMachineGunGain.gain.setTargetAtTime(0, now, 0.015);
        try {
          prevSource.stop(now + 0.06);
        } catch {
          // Ignore stop errors
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = cached;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0, Math.min(2, volume)), now);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.onended = () => {
        if (this.activeMachineGunSource === source) {
          this.activeMachineGunSource = null;
          this.activeMachineGunGain = null;
        }
      };
      this.activeMachineGunSource = source;
      this.activeMachineGunGain = gain;
      source.start(now);
      return;
    }

    if (typeof Audio !== 'undefined') {
      if (this.activeMachineGunEl) {
        this.activeMachineGunEl.pause();
      }
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      this.activeMachineGunEl = el;
      void el.play().catch(() => {
        // Ignore browser autoplay restrictions
      });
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

  private playBufferSegment(
    ctx: AudioContext,
    buffer: AudioBuffer,
    volume: number,
    trimStartSec?: number,
    trimEndSec?: number
  ): void {
    const { offset, duration } = clampSegment(buffer.duration, trimStartSec, trimEndSec);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(2, volume));
    source.connect(gain);
    gain.connect(ctx.destination);
    if (typeof duration === 'number') {
      source.start(0, offset, duration);
    } else {
      source.start(0, offset);
    }
  }

  private async ensureCustomBuffer(
    ctx: AudioContext,
    customAudioId: string
  ): Promise<AudioBuffer | null> {
    const cacheKey = `custom:${customAudioId}`;
    const existing = this.bufferCache.get(cacheKey);
    if (existing) return existing;
    if (this.loadingKeys.has(cacheKey)) return null;
    this.loadingKeys.add(cacheKey);
    try {
      const stored = await loadCustomAudioClip(customAudioId);
      if (!stored) return null;
      const decoded = await ctx.decodeAudioData(stored.buffer.slice(0));
      this.bufferCache.set(cacheKey, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.loadingKeys.delete(cacheKey);
    }
  }

  private preloadAllClips(ctx: AudioContext): void {
    const urls = [
      ...Object.values(GUNNER_AUDIO_FILES),
      ...Object.values(SWORDMAN_AUDIO_FILES),
      ...Object.values(ARCHER_AUDIO_FILES),
      ...Object.values(MONK_AUDIO_FILES),
      ...Object.values(MAGE_AUDIO_FILES),
    ];
    for (const url of urls) {
      if (this.bufferCache.has(url) || this.loadingKeys.has(url)) continue;
      this.loadingKeys.add(url);
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((arr) => ctx.decodeAudioData(arr))
        .then((decoded) => {
          this.bufferCache.set(url, decoded);
        })
        .catch(() => {
          // Ignore preload failures
        })
        .finally(() => {
          this.loadingKeys.delete(url);
        });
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
