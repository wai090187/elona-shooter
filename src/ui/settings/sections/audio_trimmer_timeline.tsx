import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { computeWaveformPeaks } from '../../../core/audio/audio_preview';
import { AudioTrimmerControls } from './audio_trimmer_controls';
import { computeTrimRangeFromDrag, type TrimDragMode, type TrimDragState } from './audio_trimmer_helpers';
import { AudioTrimmerWaveform } from './audio_trimmer_waveform';

interface AudioTrimmerTimelineProps {
  buffer: AudioBuffer;
  trimStartSec: number;
  trimEndSec: number;
  isPlaying: boolean;
  playheadSec: number | null;
  onChangeTrim: (nextStartSec: number, nextEndSec: number) => void;
  onTogglePlay: () => void;
}

export function AudioTrimmerTimeline({
  buffer, trimStartSec, trimEndSec, isPlaying, playheadSec, onChangeTrim, onTogglePlay,
}: AudioTrimmerTimelineProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const dragStateRef = useRef<TrimDragState | null>(null);

  const duration = Math.max(0.05, buffer.duration);
  const minSpan = Math.min(0.08, duration * 0.2);
  const safeStart = Math.max(0, Math.min(duration - minSpan, trimStartSec));
  const safeEnd = Math.min(duration, Math.max(safeStart + minSpan, trimEndSec));
  const startPct = (safeStart / duration) * 100;
  const endPct = (safeEnd / duration) * 100;

  useEffect(() => { setPeaks(computeWaveformPeaks(buffer, 96)); }, [buffer]);

  const startDrag = (mode: TrimDragMode, e: PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = { mode, startClientX: e.clientX, initStart: safeStart, initEnd: safeEnd };
  };

  const moveDrag = (e: PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag || !track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const deltaSec = ((e.clientX - drag.startClientX) / rect.width) * duration;
    const [nextStart, nextEnd] = computeTrimRangeFromDrag(drag, deltaSec, duration, minSpan);
    onChangeTrim(nextStart, nextEnd);
  };

  const endDrag = () => { dragStateRef.current = null; };
  const bindDrag = (mode: TrimDragMode) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => startDrag(mode, e),
    onPointerMove: moveDrag,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  });

  return (
    <div className="mt-2.5 flex flex-col gap-2 rounded-md border border-slate-700/80 bg-slate-950/90 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-amber-300">
          Cắt đoạn phát ({(safeEnd - safeStart).toFixed(2)}s / {duration.toFixed(2)}s)
        </span>
        <span className="font-mono tabular-nums text-slate-400">
          {safeStart.toFixed(2)}s – {safeEnd.toFixed(2)}s
        </span>
      </div>

      <div ref={trackRef} className="relative h-14 w-full select-none overflow-hidden rounded border border-slate-800 bg-slate-900">
        <AudioTrimmerWaveform peaks={peaks} startPct={startPct} endPct={endPct} />
        <div className="pointer-events-none absolute inset-y-0 left-0 bg-slate-950/60" style={{ width: `${startPct}%` }} />
        <div className="pointer-events-none absolute inset-y-0 right-0 bg-slate-950/60" style={{ width: `${Math.max(0, 100 - endPct)}%` }} />
        <div
          {...bindDrag('move')}
          style={{ left: `${startPct}%`, width: `${Math.max(1, endPct - startPct)}%` }}
          className="absolute inset-y-0 cursor-grab border-y-2 border-amber-400 bg-amber-400/10 active:cursor-grabbing"
          title="Kéo để di chuyển đoạn chọn"
        />
        <button
          type="button"
          aria-label="Điểm bắt đầu"
          {...bindDrag('start')}
          style={{ left: `calc(${startPct}% - 6px)` }}
          className="absolute inset-y-0 z-10 flex w-3 cursor-ew-resize items-center justify-center rounded-l bg-amber-400 text-slate-950 shadow"
        >
          <span className="h-5 w-0.5 rounded-full bg-slate-950" />
        </button>
        <button
          type="button"
          aria-label="Điểm kết thúc"
          {...bindDrag('end')}
          style={{ left: `calc(${endPct}% - 6px)` }}
          className="absolute inset-y-0 z-10 flex w-3 cursor-ew-resize items-center justify-center rounded-r bg-amber-400 text-slate-950 shadow"
        >
          <span className="h-5 w-0.5 rounded-full bg-slate-950" />
        </button>
        {playheadSec !== null && (
          <div
            className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
            style={{ left: `${Math.max(0, Math.min(100, (playheadSec / duration) * 100))}%` }}
          />
        )}
      </div>

      <AudioTrimmerControls
        safeStart={safeStart}
        safeEnd={safeEnd}
        duration={duration}
        minSpan={minSpan}
        isPlaying={isPlaying}
        onChangeTrim={onChangeTrim}
        onTogglePlay={onTogglePlay}
      />
    </div>
  );
}
