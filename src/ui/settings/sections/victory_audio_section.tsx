import { useRef } from 'react';
import { Play, RotateCcw, Scissors, Square, Upload, Volume2 } from 'lucide-react';
import type { SkillAudioConfig } from '../../../shared/runtime_config';
import { AudioTrimmerTimeline } from './audio_trimmer_timeline';
import { useVictoryAudio } from './use_victory_audio';

interface VictoryAudioSectionProps {
  audioCfg: SkillAudioConfig;
  onUpdateAudio: (next: SkillAudioConfig) => void;
}

export function VictoryAudioSection({ audioCfg, onUpdateAudio }: VictoryAudioSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    trimOpen, setTrimOpen, buffer, loading, isPlaying, playheadSec, errorMsg,
    volumePercent, trimStart, trimEnd, handleUpload, handleTogglePlay, handleReset,
  } = useVictoryAudio(audioCfg, onUpdateAudio);

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-amber-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Âm thanh chúc mừng qua Map
          </h3>
        </div>
        <span className="text-[11px] text-slate-400">
          {audioCfg.customAudioName ?? 'Nhạc chiến thắng mặc định'}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={fileInputRef} type="file" accept="audio/*" onChange={(e) => void handleUpload(e)} className="hidden" />
        <button type="button" onClick={() => void handleTogglePlay()} className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer">
          {isPlaying ? <Square className="h-3.5 w-3.5 text-amber-300" /> : <Play className="h-3.5 w-3.5 text-emerald-300" />}
          {isPlaying ? 'Dừng' : 'Nghe thử'}
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/30 cursor-pointer">
          <Upload className="h-3.5 w-3.5" /> Tải âm thanh lên
        </button>
        {audioCfg.customAudioId && (
          <button type="button" onClick={() => setTrimOpen((v) => !v)} className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer">
            <Scissors className="h-3.5 w-3.5 text-sky-300" /> {trimOpen ? 'Ẩn cắt âm' : 'Cắt đoạn'}
          </button>
        )}
        {(audioCfg.customAudioId || volumePercent !== 100) && (
          <button type="button" onClick={handleReset} className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-slate-700 cursor-pointer">
            <RotateCcw className="h-3.5 w-3.5" /> Mặc định
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="text-[11px] text-slate-400 shrink-0">Âm lượng</span>
        <input type="range" min={0} max={200} step={5} value={volumePercent} onChange={(e) => onUpdateAudio({ ...audioCfg, volumePercent: Math.max(0, Math.min(200, Number(e.target.value))) })} className="h-1.5 flex-1 cursor-pointer accent-amber-400" />
        <span className="w-11 text-right font-mono text-[11px] font-semibold tabular-nums text-amber-300">{volumePercent}%</span>
      </div>

      {errorMsg && <p className="mt-2 text-[11px] text-rose-400">{errorMsg}</p>}
      {trimOpen && loading && <p className="mt-2 text-[11px] text-slate-400">Đang tải sóng âm...</p>}
      {trimOpen && !loading && buffer && (
        <AudioTrimmerTimeline
          buffer={buffer}
          trimStartSec={trimStart}
          trimEndSec={trimEnd > trimStart ? trimEnd : buffer.duration}
          isPlaying={isPlaying}
          playheadSec={playheadSec}
          onChangeTrim={(nextStart, nextEnd) => onUpdateAudio({ ...audioCfg, volumePercent, durationSec: Math.round(buffer.duration * 1000) / 1000, trimStartSec: nextStart, trimEndSec: nextEnd })}
          onTogglePlay={() => void handleTogglePlay()}
        />
      )}
    </div>
  );
}
