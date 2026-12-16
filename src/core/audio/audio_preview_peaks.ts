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
