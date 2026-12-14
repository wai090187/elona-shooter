import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Play, RotateCcw, Scissors, Square, Upload, Volume2 } from 'lucide-react';
import { SKILL_DEFAULT_AUDIO_MAP, type PaladinSynthKind, type SynthShotKind } from '../../../core/audio/audio_assets';
import {
  cacheDecodedPreviewBuffer,
  decodeUploadedAudioFile,
  loadPreviewAudioBuffer,
  playAudioBufferSegmentPreview,
} from '../../../core/audio/audio_preview';
import { playPaladinSynth, playShotSynth } from '../../../core/audio/audio_synth';
import { saveCustomAudioClip } from '../../../core/audio/custom_audio_store';
import type { HeroSkillConfig, SkillAudioConfig } from '../../../shared/runtime_config';
import { AudioTrimmerTimeline } from './audio_trimmer_timeline';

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopPreviewRef = useRef<(() => void) | null>(null);
  const [trimOpen, setTrimOpen] = useState(false);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [loadingBuffer, setLoadingBuffer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioCfg = skill.audio ?? { volumePercent: 100 };
  const volumePercent = Math.max(0, Math.min(200, audioCfg.volumePercent ?? 100));
  const defaultSpec = SKILL_DEFAULT_AUDIO_MAP[skill.projectileType];
  const hasAudioFile = Boolean(audioCfg.customAudioId || defaultSpec?.url);
  const hasCustomOrTrim = Boolean(
    audioCfg.customAudioId ||
      typeof audioCfg.trimStartSec === 'number' ||
      typeof audioCfg.trimEndSec === 'number' ||
      volumePercent !== 100
  );

  const stopPreview = () => {
    stopPreviewRef.current?.();
    stopPreviewRef.current = null;
    setIsPlaying(false);
    setPlayheadSec(null);
  };

  useEffect(() => {
    return () => {
      stopPreviewRef.current?.();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!trimOpen || !hasAudioFile) return;
    setLoadingBuffer(true);
    setErrorMsg(null);
    void loadPreviewAudioBuffer({
      customAudioId: audioCfg.customAudioId,
      url: audioCfg.customAudioId ? undefined : defaultSpec?.url,
    }).then((decoded) => {
      if (cancelled) return;
      setLoadingBuffer(false);
      if (!decoded) {
        setErrorMsg('Không thể giải mã file âm thanh.');
        return;
      }
      setBuffer(decoded);
    });
    return () => {
      cancelled = true;
    };
  }, [trimOpen, hasAudioFile, audioCfg.customAudioId, defaultSpec?.url]);

  const handleUploadChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopPreview();
    setErrorMsg(null);
    try {
      const decoded = await decodeUploadedAudioFile(file);
      if (!decoded) {
        setErrorMsg('Trình duyệt không hỗ trợ giải mã file audio này.');
        return;
      }
      const clipId = `custom_${heroKey}_${skillKey}_${Date.now()}`;
      const saved = await saveCustomAudioClip(clipId, file.name, file.type || 'audio/mpeg', decoded.arrayBuffer);
      if (!saved) {
        setErrorMsg('Không thể lưu audio vào bộ nhớ trình duyệt.');
        return;
      }
      cacheDecodedPreviewBuffer(clipId, decoded.audioBuffer);
      setBuffer(decoded.audioBuffer);
      const dur = Math.round(decoded.audioBuffer.duration * 1000) / 1000;
      onUpdateAudio({
        volumePercent,
        customAudioId: clipId,
        customAudioName: file.name,
        durationSec: dur,
        trimStartSec: 0,
        trimEndSec: dur,
      });
      setTrimOpen(true);
    } catch {
      setErrorMsg('File không phải định dạng audio hợp lệ.');
    }
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPreview();
      return;
    }
    setErrorMsg(null);

    if (!hasAudioFile) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const mult = volumePercent / 100;
      const pType = skill.projectileType;
      if (pType === 'fire_phoenix' || pType === 'mage_bolt') {
        playShotSynth(ctx, pType as SynthShotKind, mult);
      } else if (pType.startsWith('pala_')) {
        const kind: PaladinSynthKind =
          pType === 'pala_holy_jump' ? 'pala_holy_jump_land' : (pType as PaladinSynthKind);
        playPaladinSynth(ctx, kind, mult);
      }
      window.setTimeout(() => void ctx.close(), 600);
      return;
    }

    const activeBuffer =
      buffer ??
      (await loadPreviewAudioBuffer({
        customAudioId: audioCfg.customAudioId,
        url: audioCfg.customAudioId ? undefined : defaultSpec?.url,
      }));
    if (!activeBuffer) {
      setErrorMsg('Không tải được dữ liệu âm thanh để nghe thử.');
      return;
    }
    setBuffer(activeBuffer);
    const startSec = audioCfg.trimStartSec ?? 0;
    const endSec = audioCfg.trimEndSec ?? activeBuffer.duration;
    const baseVol = audioCfg.customAudioId ? 0.65 : defaultSpec?.baseVolume ?? 0.5;
    setIsPlaying(true);
    stopPreviewRef.current = playAudioBufferSegmentPreview({
      buffer: activeBuffer,
      volume: baseVol * (volumePercent / 100),
      startSec,
      endSec,
      onProgress: (sec) => setPlayheadSec(sec),
      onEnded: () => {
        stopPreviewRef.current = null;
        setIsPlaying(false);
        setPlayheadSec(null);
      },
    });
  };

  const handleResetDefault = () => {
    stopPreview();
    setBuffer(null);
    setTrimOpen(false);
    setErrorMsg(null);
    onUpdateAudio({ volumePercent: 100 });
  };

  const trimStart = audioCfg.trimStartSec ?? 0;
  const trimEnd = audioCfg.trimEndSec ?? buffer?.duration ?? audioCfg.durationSec ?? 0;

  return (
    <div className="mt-3 border-t border-slate-800/70 pt-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <Volume2 className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-medium text-slate-300">Âm thanh skill</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
            {audioCfg.customAudioName
              ? audioCfg.customAudioName
              : defaultSpec?.isSynthDefault
              ? 'Tổng hợp mặc định'
              : 'Mặc định'}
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
            onClick={() => void handleTogglePlay()}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            {isPlaying ? <Square className="h-3 w-3 text-amber-400" /> : <Play className="h-3 w-3 text-emerald-400" />}
            {isPlaying ? 'Dừng' : 'Nghe thử'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => void handleUploadChange(e)}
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
              onClick={() => setTrimOpen((prev) => !prev)}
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
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
              title="Khôi phục âm thanh mặc định"
            >
              <RotateCcw className="h-3 w-3" />
              Mặc định
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-[11px] text-slate-400 shrink-0">Âm lượng</span>
        <input
          type="range"
          min={0}
          max={200}
          step={5}
          value={volumePercent}
          onChange={(e) =>
            onUpdateAudio({
              ...audioCfg,
              volumePercent: Math.max(0, Math.min(200, Number(e.target.value))),
            })
          }
          className="h-1.5 flex-1 cursor-pointer accent-amber-400"
        />
        <span className="w-11 text-right font-mono text-[11px] font-semibold tabular-nums text-amber-300">
          {volumePercent}%
        </span>
      </div>

      {errorMsg && <p className="mt-1.5 text-[11px] text-rose-400">{errorMsg}</p>}

      {trimOpen && loadingBuffer && (
        <div className="mt-2 rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
          Đang tải sóng âm...
        </div>
      )}

      {trimOpen && !loadingBuffer && buffer && (
        <AudioTrimmerTimeline
          buffer={buffer}
          trimStartSec={trimStart}
          trimEndSec={trimEnd > trimStart ? trimEnd : buffer.duration}
          isPlaying={isPlaying}
          playheadSec={playheadSec}
          onChangeTrim={(nextStart, nextEnd) =>
            onUpdateAudio({
              ...audioCfg,
              volumePercent,
              durationSec: Math.round(buffer.duration * 1000) / 1000,
              trimStartSec: nextStart,
              trimEndSec: nextEnd,
            })
          }
          onTogglePlay={() => void handleTogglePlay()}
        />
      )}
    </div>
  );
}
