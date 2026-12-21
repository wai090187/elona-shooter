import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  cacheDecodedPreviewBuffer,
  decodeUploadedAudioFile,
  loadPreviewAudioBuffer,
  playAudioBufferSegmentPreview,
} from '../../../core/audio/audio_preview';
import { playMapVictorySynth } from '../../../core/audio/audio_synth';
import { saveCustomAudioClip } from '../../../core/audio/custom_audio_store';
import type { SkillAudioConfig } from '../../../shared/runtime_config';

export function useVictoryAudio(
  audioCfg: SkillAudioConfig,
  onUpdateAudio: (next: SkillAudioConfig) => void
) {
  const stopPreviewRef = useRef<(() => void) | null>(null);
  const [trimOpen, setTrimOpen] = useState(false);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const volumePercent = Math.max(0, Math.min(200, audioCfg.volumePercent ?? 100));
  const trimStart = audioCfg.trimStartSec ?? 0;
  const trimEnd = audioCfg.trimEndSec ?? buffer?.duration ?? audioCfg.durationSec ?? 0;

  const stopPreview = () => {
    stopPreviewRef.current?.();
    stopPreviewRef.current = null;
    setIsPlaying(false);
    setPlayheadSec(null);
  };

  useEffect(() => () => { stopPreviewRef.current?.(); }, []);

  useEffect(() => {
    let cancelled = false;
    if (!trimOpen || !audioCfg.customAudioId) return;
    setLoading(true);
    setErrorMsg(null);
    void loadPreviewAudioBuffer({ customAudioId: audioCfg.customAudioId }).then((decoded) => {
      if (cancelled) return;
      setLoading(false);
      if (!decoded) { setErrorMsg('Không thể giải mã file âm thanh.'); return; }
      setBuffer(decoded);
    });
    return () => { cancelled = true; };
  }, [trimOpen, audioCfg.customAudioId]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopPreview();
    setErrorMsg(null);
    try {
      const decoded = await decodeUploadedAudioFile(file);
      if (!decoded) { setErrorMsg('Trình duyệt không hỗ trợ file audio này.'); return; }
      const clipId = `custom_map_victory_${Date.now()}`;
      const saved = await saveCustomAudioClip(clipId, file.name, file.type || 'audio/mpeg', decoded.arrayBuffer);
      if (!saved) { setErrorMsg('Không thể lưu audio vào trình duyệt.'); return; }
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
    if (!audioCfg.customAudioId) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      playMapVictorySynth(ctx, volumePercent / 100);
      window.setTimeout(() => void ctx.close(), 1800);
      return;
    }
    const active = buffer ?? (await loadPreviewAudioBuffer({ customAudioId: audioCfg.customAudioId }));
    if (!active) { setErrorMsg('Không tải được âm thanh để nghe thử.'); return; }
    setBuffer(active);
    setIsPlaying(true);
    stopPreviewRef.current = playAudioBufferSegmentPreview({
      buffer: active,
      volume: 0.75 * (volumePercent / 100),
      startSec: trimStart,
      endSec: audioCfg.trimEndSec ?? active.duration,
      onProgress: setPlayheadSec,
      onEnded: () => { stopPreviewRef.current = null; setIsPlaying(false); setPlayheadSec(null); },
    });
  };

  const handleReset = () => {
    stopPreview();
    setBuffer(null);
    setTrimOpen(false);
    onUpdateAudio({ volumePercent: 100 });
  };

  return {
    trimOpen, setTrimOpen, buffer, loading, isPlaying, playheadSec, errorMsg,
    volumePercent, trimStart, trimEnd, handleUpload, handleTogglePlay, handleReset,
  };
}
