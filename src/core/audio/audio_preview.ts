import { loadCustomAudioClip } from './custom_audio_store';

let previewCtx: AudioContext | null = null;
const previewBufferCache = new Map<string, AudioBuffer>();

function getPreviewContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!previewCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    previewCtx = new AudioCtx();
  }
  if (previewCtx.state === 'suspended') {
    void previewCtx.resume();
  }
  return previewCtx;
}

export async function decodeUploadedAudioFile(
  file: File
): Promise<{ arrayBuffer: ArrayBuffer; audioBuffer: AudioBuffer } | null> {
  const ctx = getPreviewContext();
  if (!ctx) return null;
  const arrayBuffer = await file.arrayBuffer();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  return { arrayBuffer, audioBuffer };
}

export async function loadPreviewAudioBuffer(opts: {
  url?: string;
  customAudioId?: string;
}): Promise<AudioBuffer | null> {
  const ctx = getPreviewContext();
  if (!ctx) return null;

  const key = opts.customAudioId
    ? `custom:${opts.customAudioId}`
    : opts.url
    ? `url:${opts.url}`
    : '';
  if (!key) return null;

  const cached = previewBufferCache.get(key);
  if (cached) return cached;

  try {
    let raw: ArrayBuffer | null = null;
    if (opts.customAudioId) {
      const stored = await loadCustomAudioClip(opts.customAudioId);
      raw = stored ? stored.buffer.slice(0) : null;
    } else if (opts.url) {
      const res = await fetch(opts.url);
      if (res.ok) raw = await res.arrayBuffer();
    }
    if (!raw) return null;
    const decoded = await ctx.decodeAudioData(raw);
    previewBufferCache.set(key, decoded);
    return decoded;
  } catch {
    return null;
  }
}

export function cacheDecodedPreviewBuffer(customAudioId: string, buffer: AudioBuffer): void {
  previewBufferCache.set(`custom:${customAudioId}`, buffer);
}

export function computeWaveformPeaks(buffer: AudioBuffer, barCount = 96): number[] {
  const channel = buffer.getChannelData(0);
  if (channel.length === 0 || barCount <= 0) return [];
  const step = Math.max(1, Math.floor(channel.length / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.01;
  for (let i = 0; i < barCount; i++) {
    const start = i * step;
    const end = Math.min(channel.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(channel[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return peaks.map((p) => Math.max(0.08, p / maxPeak));
}

export function playAudioBufferSegmentPreview(opts: {
  buffer: AudioBuffer;
  volume: number;
  startSec: number;
  endSec: number;
  onProgress: (currentSec: number) => void;
  onEnded: () => void;
}): () => void {
  const ctx = getPreviewContext();
  if (!ctx) {
    opts.onEnded();
    return () => {};
  }

  const safeStart = Math.max(0, Math.min(Math.max(0, opts.buffer.duration - 0.05), opts.startSec));
  const safeEnd = Math.min(opts.buffer.duration, Math.max(safeStart + 0.05, opts.endSec));
  const duration = safeEnd - safeStart;

  const source = ctx.createBufferSource();
  source.buffer = opts.buffer;
  const gain = ctx.createGain();
  gain.gain.value = Math.max(0, Math.min(2, opts.volume));
  source.connect(gain);
  gain.connect(ctx.destination);

  const startedAt = ctx.currentTime;
  let stopped = false;
  let rafId = 0;

  const tick = () => {
    if (stopped) return;
    const elapsed = ctx.currentTime - startedAt;
    if (elapsed >= duration) {
      opts.onProgress(safeEnd);
      return;
    }
    opts.onProgress(safeStart + elapsed);
    rafId = window.requestAnimationFrame(tick);
  };

  source.onended = () => {
    if (stopped) return;
    stopped = true;
    window.cancelAnimationFrame(rafId);
    opts.onEnded();
  };

  source.start(0, safeStart, duration);
  rafId = window.requestAnimationFrame(tick);

  return () => {
    if (stopped) return;
    stopped = true;
    window.cancelAnimationFrame(rafId);
    try {
      source.stop();
    } catch {
      // Ignore already stopped
    }
    opts.onEnded();
  };
}
