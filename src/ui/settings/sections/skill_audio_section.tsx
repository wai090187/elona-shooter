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
  const c = useSkillAudioControls({ heroKey, skillKey, skill, onUpdateAudio });
  const trimStart = c.audioCfg.trimStartSec ?? 0;
  const trimEnd = c.audioCfg.trimEndSec ?? c.buffer?.duration ?? c.audioCfg.durationSec ?? 0;

  return (
    <div className="mt-3 border-t border-slate-800/70 pt-2.5">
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
  );
}
