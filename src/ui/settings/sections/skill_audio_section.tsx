import { useState } from 'react';
import { ChevronDown, ChevronRight, Volume2 } from 'lucide-react';
import type { HeroSkillConfig, SkillAudioConfig } from '../../../shared/runtime_config';
import { AudioTrimmerTimeline } from './audio_trimmer_timeline';
import { SkillAudioToolbar } from './skill_audio_toolbar';
import { useSkillAudioControls } from './use_skill_audio_controls';

interface SkillAudioSectionProps {
  heroKey: string;
  skillKey: string;
  skill: HeroSkillConfig;
  onUpdateAudio: (next: SkillAudioConfig) => void;
}

export function SkillAudioSection({
  heroKey,
  skillKey,
  skill,
  onUpdateAudio,
}: SkillAudioSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const c = useSkillAudioControls({ heroKey, skillKey, skill, onUpdateAudio });
  const trimStart = c.audioCfg.trimStartSec ?? 0;
  const trimEnd = c.audioCfg.trimEndSec ?? c.buffer?.duration ?? c.audioCfg.durationSec ?? 0;
  const sourceLabel = c.audioCfg.customAudioName
    ? c.audioCfg.customAudioName
    : c.isSynthDefault
      ? 'Tổng hợp mặc định'
      : 'Mặc định';

  return (
    <div className="mt-2 border-t border-slate-800/70 pt-2">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-slate-800/60 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
          {expanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
          <Volume2 className="h-3.5 w-3.5 text-amber-400" />
          Âm thanh skill
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-sans text-slate-300">{sourceLabel}</span>
          <span className="text-amber-300">{c.volumePercent}%</span>
        </span>
      </button>

      {expanded && (
        <div className="mt-2">
          <SkillAudioToolbar
            audioCfg={c.audioCfg}
            isSynthDefault={c.isSynthDefault}
            isPlaying={c.isPlaying}
            hasAudioFile={c.hasAudioFile}
            trimOpen={c.trimOpen}
            hasCustomOrTrim={c.hasCustomOrTrim}
            fileInputRef={c.fileInputRef}
            onTogglePlay={() => void c.handleTogglePlay()}
            onUploadChange={(e) => void c.handleUploadChange(e)}
            onToggleTrim={() => c.setTrimOpen((prev) => !prev)}
            onResetDefault={c.handleResetDefault}
          />

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-400 shrink-0">Âm lượng</span>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={c.volumePercent}
              onChange={(e) =>
                onUpdateAudio({
                  ...c.audioCfg,
                  volumePercent: Math.max(0, Math.min(200, Number(e.target.value))),
                })
              }
              className="h-1.5 flex-1 cursor-pointer accent-amber-400"
            />
            <span className="w-11 text-right font-mono text-[11px] font-semibold tabular-nums text-amber-300">
              {c.volumePercent}%
            </span>
          </div>

          {c.errorMsg && <p className="mt-1.5 text-[11px] text-rose-400">{c.errorMsg}</p>}

          {c.trimOpen && c.loadingBuffer && (
            <div className="mt-2 rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
              Đang tải sóng âm...
            </div>
          )}

          {c.trimOpen && !c.loadingBuffer && c.buffer && (
            <AudioTrimmerTimeline
              buffer={c.buffer}
              trimStartSec={trimStart}
              trimEndSec={trimEnd > trimStart ? trimEnd : c.buffer.duration}
              isPlaying={c.isPlaying}
              playheadSec={c.playheadSec}
              onChangeTrim={(nextStart, nextEnd) =>
                onUpdateAudio({
                  ...c.audioCfg,
                  volumePercent: c.volumePercent,
                  durationSec: Math.round(c.buffer!.duration * 1000) / 1000,
                  trimStartSec: nextStart,
                  trimEndSec: nextEnd,
                })
              }
              onTogglePlay={() => void c.handleTogglePlay()}
            />
          )}
        </div>
      )}
    </div>
  );
}
