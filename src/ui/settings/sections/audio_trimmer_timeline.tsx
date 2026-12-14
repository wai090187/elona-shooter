import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Square } from 'lucide-react';
import { computeWaveformPeaks } from '../../../core/audio/audio_preview';

interface AudioTrimmerTimelineProps {
  buffer: AudioBuffer;
  trimStartSec: number;
  trimEndSec: number;
  isPlaying: boolean;
  playheadSec: number | null;
  onChangeTrim: (nextStartSec: number, nextEndSec: number) => void;
  onTogglePlay: () => void;
}

type DragMode = 'start' | 'end' | 'move';

function roundTime(sec: number): number {
  return Math.round(sec * 1000) / 1000;
}

export function AudioTrimmerTimeline({
  buffer,
  trimStartSec,
  trimEndSec,
  isPlaying,
  playheadSec,
  onChangeTrim,
  onTogglePlay,
}: AudioTrimmerTimelineProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const dragStateRef = useRef<{
    mode: DragMode;
    startClientX: number;
    initStart: number;
    initEnd: number;
  } | null>(null);

  const duration = Math.max(0.05, buffer.duration);
  const minSpan = Math.min(0.08, duration * 0.2);
  const safeStart = Math.max(0, Math.min(duration - minSpan, trimStartSec));
  const safeEnd = Math.min(duration, Math.max(safeStart + minSpan, trimEndSec));
  const startPct = (safeStart / duration) * 100;
  const endPct = (safeEnd / duration) * 100;

  useEffect(() => {
    setPeaks(computeWaveformPeaks(buffer, 96));
  }, [buffer]);

  const startDrag = (mode: DragMode, e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startClientX: e.clientX,
      initStart: safeStart,
      initEnd: safeEnd,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag || !track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const deltaSec = ((e.clientX - drag.startClientX) / rect.width) * duration;

    if (drag.mode === 'start') {
      const nextStart = Math.max(0, Math.min(drag.initEnd - minSpan, drag.initStart + deltaSec));
      onChangeTrim(roundTime(nextStart), roundTime(drag.initEnd));
    } else if (drag.mode === 'end') {
      const nextEnd = Math.min(duration, Math.max(drag.initStart + minSpan, drag.initEnd + deltaSec));
      onChangeTrim(roundTime(drag.initStart), roundTime(nextEnd));
    } else {
      const span = drag.initEnd - drag.initStart;
      const clampedStart = Math.max(0, Math.min(duration - span, drag.initStart + deltaSec));
      onChangeTrim(roundTime(clampedStart), roundTime(clampedStart + span));
    }
  };

  const endDrag = () => {
    dragStateRef.current = null;
  };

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

      <div
        ref={trackRef}
        className="relative h-14 w-full select-none overflow-hidden rounded border border-slate-800 bg-slate-900"
      >
        <div className="pointer-events-none flex h-full w-full items-center gap-[1px] px-0.5">
          {peaks.map((amp, idx) => {
            const barPct = ((idx + 0.5) / Math.max(1, peaks.length)) * 100;
            const active = barPct >= startPct && barPct <= endPct;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-colors ${
                  active ? 'bg-amber-400' : 'bg-slate-600/50'
                }`}
                style={{ height: `${Math.round(amp * 84)}%` }}
              />
            );
          })}
        </div>

        <div
          className="pointer-events-none absolute inset-y-0 left-0 bg-slate-950/60"
          style={{ width: `${startPct}%` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 bg-slate-950/60"
          style={{ width: `${Math.max(0, 100 - endPct)}%` }}
        />

        <div
          onPointerDown={(e) => startDrag('move', e)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ left: `${startPct}%`, width: `${Math.max(1, endPct - startPct)}%` }}
          className="absolute inset-y-0 cursor-grab border-y-2 border-amber-400 bg-amber-400/10 active:cursor-grabbing"
          title="Kéo để di chuyển đoạn chọn"
        />

        <button
          type="button"
          aria-label="Điểm bắt đầu"
          onPointerDown={(e) => startDrag('start', e)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ left: `calc(${startPct}% - 6px)` }}
          className="absolute inset-y-0 z-10 flex w-3 cursor-ew-resize items-center justify-center rounded-l bg-amber-400 text-slate-950 shadow"
        >
          <span className="h-5 w-0.5 rounded-full bg-slate-950" />
        </button>

        <button
          type="button"
          aria-label="Điểm kết thúc"
          onPointerDown={(e) => startDrag('end', e)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1 text-slate-400">
            <span>Từ</span>
            <input
              type="number"
              step={0.05}
              min={0}
              max={roundTime(safeEnd - minSpan)}
              value={roundTime(safeStart)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isFinite(v)) return;
                onChangeTrim(roundTime(Math.max(0, Math.min(safeEnd - minSpan, v))), safeEnd);
              }}
              className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-100"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-400">
            <span>Đến</span>
            <input
              type="number"
              step={0.05}
              min={roundTime(safeStart + minSpan)}
              max={roundTime(duration)}
              value={roundTime(safeEnd)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isFinite(v)) return;
                onChangeTrim(safeStart, roundTime(Math.min(duration, Math.max(safeStart + minSpan, v))));
              }}
              className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-100"
            />
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            {isPlaying ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {isPlaying ? 'Dừng' : 'Nghe đoạn'}
          </button>
          <button
            type="button"
            onClick={() => onChangeTrim(0, roundTime(duration))}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Chọn hết
          </button>
        </div>
      </div>
    </div>
  );
}
