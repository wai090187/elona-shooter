import { clampAudioSegment } from './audio_clip_loader';

export function playAudioBufferSegment(
  ctx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  trimStartSec?: number,
  trimEndSec?: number
): void {
  const { offset, duration } = clampAudioSegment(buffer.duration, trimStartSec, trimEndSec);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = Math.max(0, Math.min(2, volume));
  source.connect(gain);
  gain.connect(ctx.destination);
  if (typeof duration === 'number') source.start(0, offset, duration);
  else source.start(0, offset);
}

export function startMachineGunBufferNode(
  ctx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  prevSource: AudioBufferSourceNode | null,
  prevGain: GainNode | null,
  onEnded: (source: AudioBufferSourceNode) => void
): { source: AudioBufferSourceNode; gain: GainNode } {
  const now = ctx.currentTime;
  if (prevGain && prevSource) {
    prevGain.gain.cancelScheduledValues(now);
    prevGain.gain.setTargetAtTime(0, now, 0.015);
    try {
      prevSource.stop(now + 0.06);
    } catch {
      // ignore already stopped source
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0, Math.min(2, volume)), now);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.onended = () => onEnded(source);
  source.start(now);
  return { source, gain };
}
