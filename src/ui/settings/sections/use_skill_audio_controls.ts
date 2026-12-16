import { useEffect, useRef, useState, type ChangeEvent } from 'react';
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

export function useSkillAudioControls(params: {
  heroKey: string;
  skillKey: string;
  skill: HeroSkillConfig;
  onUpdateAudio: (next: SkillAudioConfig) => void;
}) {
  const { heroKey, skillKey, skill, onUpdateAudio } = params;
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

  useEffect(() => () => { stopPreviewRef.current?.(); }, []);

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
      if (!decoded) { setErrorMsg('Không thể giải mã file âm thanh.'); return; }
      setBuffer(decoded);
    });
    return () => { cancelled = true; };
  }, [trimOpen, hasAudioFile, audioCfg.customAudioId, defaultSpec?.url]);

  const handleUploadChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopPreview();
    setErrorMsg(null);
    try {
      const decoded = await decodeUploadedAudioFile(file);
      if (!decoded) { setErrorMsg('Trình duyệt không hỗ trợ giải mã file audio này.'); return; }
      const clipId = `custom_${heroKey}_${skillKey}_${Date.now()}`;
      const saved = await saveCustomAudioClip(clipId, file.name, file.type || 'audio/mpeg', decoded.arrayBuffer);
      if (!saved) { setErrorMsg('Không thể lưu audio vào bộ nhớ trình duyệt.'); return; }
      cacheDecodedPreviewBuffer(clipId, decoded.audioBuffer);
      setBuffer(decoded.audioBuffer);
      const dur = Math.round(decoded.audioBuffer.duration * 1000) / 1000;
      onUpdateAudio({ volumePercent, customAudioId: clipId, customAudioName: file.name, durationSec: dur, trimStartSec: 0, trimEndSec: dur });
      setTrimOpen(true);
    } catch {
      setErrorMsg('File không phải định dạng audio hợp lệ.');
    }
  };

  const handleTogglePlay = async () => {
    if (isPlaying) { stopPreview(); return; }
    setErrorMsg(null);
    if (!hasAudioFile) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const mult = volumePercent / 100;
      const pType = skill.projectileType;
      if (pType === 'fire_phoenix' || pType === 'mage_bolt') playShotSynth(ctx, pType as SynthShotKind, mult);
      else if (pType.startsWith('pala_')) playPaladinSynth(ctx, (pType === 'pala_holy_jump' ? 'pala_holy_jump_land' : pType) as PaladinSynthKind, mult);
      window.setTimeout(() => void ctx.close(), 600);
      return;
    }
    const activeBuffer = buffer ?? (await loadPreviewAudioBuffer({ customAudioId: audioCfg.customAudioId, url: audioCfg.customAudioId ? undefined : defaultSpec?.url }));
    if (!activeBuffer) { setErrorMsg('Không tải được dữ liệu âm thanh để nghe thử.'); return; }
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
      onEnded: () => { stopPreviewRef.current = null; setIsPlaying(false); setPlayheadSec(null); },
    });
  };

  const handleResetDefault = () => {
    stopPreview();
    setBuffer(null);
    setTrimOpen(false);
    setErrorMsg(null);
    onUpdateAudio({ volumePercent: 100 });
  };

  return {
    fileInputRef, trimOpen, setTrimOpen, buffer, loadingBuffer, isPlaying, playheadSec, errorMsg,
    audioCfg, volumePercent, isSynthDefault: Boolean(defaultSpec?.isSynthDefault), hasAudioFile, hasCustomOrTrim,
    handleUploadChange, handleTogglePlay, handleResetDefault,
  };
}
