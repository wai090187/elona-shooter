import {
  ARCHER_AUDIO_FILES,
  GUNNER_AUDIO_FILES,
  MAGE_AUDIO_FILES,
  MONK_AUDIO_FILES,
  SWORDMAN_AUDIO_FILES,
} from './audio_assets';
import { loadCustomAudioClip } from './custom_audio_store';

export function clampAudioSegment(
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

export function playHtmlAudioFallback(
  url: string,
  volume: number,
  trimStartSec?: number,
  trimEndSec?: number
): void {
  if (typeof Audio === 'undefined') return;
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
      window.setTimeout(() => el.pause(), Math.max(40, (trimEndSec - offset) * 1000));
    }
  };
  if (offset > 0) {
    el.addEventListener('loadedmetadata', playEl, { once: true });
  } else {
    playEl();
  }
}

export function preloadDefaultAudioClips(
  ctx: AudioContext,
  bufferCache: Map<string, AudioBuffer>,
  loadingKeys: Set<string>
): void {
  const urls = [
    ...Object.values(GUNNER_AUDIO_FILES),
    ...Object.values(SWORDMAN_AUDIO_FILES),
    ...Object.values(ARCHER_AUDIO_FILES),
    ...Object.values(MONK_AUDIO_FILES),
    ...Object.values(MAGE_AUDIO_FILES),
  ];
  for (const url of urls) {
    if (bufferCache.has(url) || loadingKeys.has(url)) continue;
    loadingKeys.add(url);
    void fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => bufferCache.set(url, decoded))
      .catch(() => {
        // Ignore preload failures
      })
      .finally(() => {
        loadingKeys.delete(url);
      });
  }
}

export async function decodeCustomAudioBuffer(
  ctx: AudioContext,
  customAudioId: string,
  bufferCache: Map<string, AudioBuffer>,
  loadingKeys: Set<string>
): Promise<AudioBuffer | null> {
  const cacheKey = `custom:${customAudioId}`;
  const existing = bufferCache.get(cacheKey);
  if (existing) return existing;
  if (loadingKeys.has(cacheKey)) return null;
  loadingKeys.add(cacheKey);
  try {
    const stored = await loadCustomAudioClip(customAudioId);
    if (!stored) return null;
    const decoded = await ctx.decodeAudioData(stored.buffer.slice(0));
    bufferCache.set(cacheKey, decoded);
    return decoded;
  } catch {
    return null;
  } finally {
    loadingKeys.delete(cacheKey);
  }
}
