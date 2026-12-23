import type { ChangeEvent, RefObject } from 'react';
import { Play, RotateCcw, Scissors, Square, Upload, Volume2 } from 'lucide-react';
import type { SkillAudioConfig } from '../../../shared/runtime_config';

interface SkillAudioToolbarProps {
  audioCfg: SkillAudioConfig;
  isSynthDefault: boolean;
  isPlaying: boolean;
  hasAudioFile: boolean;
  trimOpen: boolean;
  hasCustomOrTrim: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onTogglePlay: () => void;
  onUploadChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onToggleTrim: () => void;
  onResetDefault: () => void;
}

export function SkillAudioToolbar({
  audioCfg,
  isSynthDefault,
  isPlaying,
  hasAudioFile,
  trimOpen,
  hasCustomOrTrim,
  fileInputRef,
  onTogglePlay,
  onUploadChange,
  onToggleTrim,
  onResetDefault,
}: SkillAudioToolbarProps) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <Volume2 className="h-3.5 w-3.5 text-amber-400" />
        <span className="font-medium text-slate-300">Âm thanh skill</span>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
          {audioCfg.customAudioName ? audioCfg.customAudioName : isSynthDefault ? 'Tổng hợp mặc định' : 'Mặc định'}
        </span>
        {typeof audioCfg.trimStartSec === 'number' && typeof audioCfg.trimEndSec === 'number' && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
            {audioCfg.trimStartSec.toFixed(2)}s–{audioCfg.trimEndSec.toFixed(2)}s
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePlay}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
        >
          {isPlaying ? <Square className="h-3 w-3 text-amber-400" /> : <Play className="h-3 w-3 text-emerald-400" />}
          {isPlaying ? 'Dừng' : 'Nghe thử'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={onUploadChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700 cursor-pointer"
        >
          <Upload className="h-3 w-3" />
          Tải audio
        </button>

        {hasAudioFile && (
          <button
            type="button"
            onClick={onToggleTrim}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
              trimOpen
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Scissors className="h-3 w-3" />
            Cắt đoạn
          </button>
        )}

        {hasCustomOrTrim && (
          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
            title="Khôi phục âm thanh mặc định"
          >
            <RotateCcw className="h-3 w-3" />
            Mặc định
          </button>
        )}
      </div>
    </div>
  );
}
