export type TrimDragMode = 'start' | 'end' | 'move';

export interface TrimDragState {
  mode: TrimDragMode;
  startClientX: number;
  initStart: number;
  initEnd: number;
}

export function roundAudioTime(sec: number): number {
  return Math.round(sec * 1000) / 1000;
}

export function computeTrimRangeFromDrag(
  drag: TrimDragState,
  deltaSec: number,
  duration: number,
  minSpan: number
): [number, number] {
  if (drag.mode === 'start') {
    const nextStart = Math.max(0, Math.min(drag.initEnd - minSpan, drag.initStart + deltaSec));
    return [roundAudioTime(nextStart), roundAudioTime(drag.initEnd)];
  }
  if (drag.mode === 'end') {
    const nextEnd = Math.min(duration, Math.max(drag.initStart + minSpan, drag.initEnd + deltaSec));
    return [roundAudioTime(drag.initStart), roundAudioTime(nextEnd)];
  }
  const span = drag.initEnd - drag.initStart;
  const clampedStart = Math.max(0, Math.min(duration - span, drag.initStart + deltaSec));
  return [roundAudioTime(clampedStart), roundAudioTime(clampedStart + span)];
}
