import { Play, RotateCcw, Square } from 'lucide-react';
import { roundAudioTime } from './audio_trimmer_helpers';

interface AudioTrimmerControlsProps {
  safeStart: number;
  safeEnd: number;
  duration: number;
  minSpan: number;
  isPlaying: boolean;
  onChangeTrim: (nextStartSec: number, nextEndSec: number) => void;
  onTogglePlay: () => void;
}

export function AudioTrimmerControls({
  safeStart,
  safeEnd,
  duration,
  minSpan,
  isPlaying,
  onChangeTrim,
  onTogglePlay,
}: AudioTrimmerControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-[11px]">
        <label className="flex items-center gap-1 text-slate-400">
          <span>Từ</span>
          <input
            type="number"
            step={0.05}
            min={0}
            max={roundAudioTime(safeEnd - minSpan)}
            value={roundAudioTime(safeStart)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (!Number.isFinite(v)) return;
              onChangeTrim(roundAudioTime(Math.max(0, Math.min(safeEnd - minSpan, v))), safeEnd);
            }}
            className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-100"
          />
        </label>
        <label className="flex items-center gap-1 text-slate-400">
          <span>Đến</span>
          <input
            type="number"
            step={0.05}
            min={roundAudioTime(safeStart + minSpan)}
            max={roundAudioTime(duration)}
            value={roundAudioTime(safeEnd)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (!Number.isFinite(v)) return;
              onChangeTrim(safeStart, roundAudioTime(Math.min(duration, Math.max(safeStart + minSpan, v))));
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
          onClick={() => onChangeTrim(0, roundAudioTime(duration))}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Chọn hết
        </button>
      </div>
    </div>
  );
}
