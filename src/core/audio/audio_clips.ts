import {
  ARCHER_AUDIO_FILES,
  GUNNER_AUDIO_FILES,
  MONK_AUDIO_FILES,
  SWORDMAN_AUDIO_FILES,
} from './audio_assets';

export class AudioClipBank {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingUrls = new Set<string>();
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
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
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

  playClip(url: string, volume = 0.48, debounceMs = 80): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.canPlayDebounced(url, debounceMs)) return;

    const ctx = this.ensureContext();
    const cached = ctx ? this.bufferCache.get(url) : undefined;
    if (ctx && cached) {
      const source = ctx.createBufferSource();
      source.buffer = cached;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      return;
    }

    if (typeof Audio !== 'undefined') {
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      void el.play().catch(() => {
        // Ignore browser autoplay restrictions before first gesture
      });
    }
  }

  playMachineGun(): void {
    if (this.muted || typeof window === 'undefined') return;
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
      gain.gain.setValueAtTime(0.42, now);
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
      el.volume = 0.42;
      this.activeMachineGunEl = el;
      void el.play().catch(() => {
        // Ignore browser autoplay restrictions before first gesture
      });
    }
  }

  dispose(): void {
    this.stopActiveMachineGun();
    this.bufferCache.clear();
    this.loadingUrls.clear();
    this.lastPlayedAt.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private preloadAllClips(ctx: AudioContext): void {
    const urls = [
      ...Object.values(GUNNER_AUDIO_FILES),
      ...Object.values(SWORDMAN_AUDIO_FILES),
      ...Object.values(ARCHER_AUDIO_FILES),
      ...Object.values(MONK_AUDIO_FILES),
    ];
    for (const url of urls) {
      if (this.bufferCache.has(url) || this.loadingUrls.has(url)) continue;
      this.loadingUrls.add(url);
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((arr) => ctx.decodeAudioData(arr))
        .then((decoded) => {
          this.bufferCache.set(url, decoded);
        })
        .catch(() => {
          // Ignore preload failures; playClip falls back to HTMLAudioElement
        })
        .finally(() => {
          this.loadingUrls.delete(url);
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
