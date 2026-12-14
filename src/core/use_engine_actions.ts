import { useCallback, useState, type RefObject } from 'react';
import type { GameEngineInstance, PlayerUiState } from './engine_types';
import {
  applyRuntimeConfig,
  resetRuntimeConfigToDefaults,
  resetRuntimeConfigToFactoryDefaults,
  saveAsDefaultRuntimeConfig,
  type RuntimeGameConfig,
} from '../shared/runtime_config';
import type { PlayerActionState } from '../shared/types';

export function useEngineActions(
  engineRef: RefObject<GameEngineInstance | null>,
  playerUi: PlayerUiState,
  mapNumber: number
) {
  const [selectedInspectorClip, setSelectedInspectorClip] = useState<PlayerActionState>('shoot');
  const [autoFire, setAutoFire] = useState(true);
  const [noCooldown, setNoCooldown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isDefeated, setIsDefeated] = useState(false);

  const markDefeated = useCallback(() => {
    setIsDefeated(true);
    setPaused(true);
  }, []);

  const handleTriggerAction = useCallback(
    (action: PlayerActionState) => {
      setSelectedInspectorClip(action);
      if (paused) {
        setPaused(false);
        engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
      }
      engineRef.current?.input.triggerAction(action);
    },
    [engineRef, paused]
  );

  const handleToggleAutoFire = () => {
    const next = !autoFire;
    setAutoFire(next);
    engineRef.current?.bus.emit('input:toggle_auto_fire', { enabled: next });
  };

  const handleToggleNoCooldown = () => {
    const next = !noCooldown;
    setNoCooldown(next);
    engineRef.current?.bus.emit('input:toggle_no_cooldown', { enabled: next });
  };

  const handleTogglePause = () => {
    if (isDefeated) return;
    const next = !paused;
    setPaused(next);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: next });
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.setMuted(next);
  };

  const handleSelectMap = (nextMapNumber: number) => {
    setIsDefeated(false);
    setPaused(false);
    engineRef.current?.squad.resetCastle();
    engineRef.current?.squad.reviveAll();
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('level:set_map', { mapNumber: nextMapNumber });
  };

  const handleReviveOrReset = () => {
    const wasDefeated = isDefeated;
    setIsDefeated(false);
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    if (!wasDefeated && playerUi.hp <= 0) {
      engineRef.current?.squad.reviveAll();
      engineRef.current?.stage.startMap(mapNumber);
      return;
    }
    engineRef.current?.squad.resetAll();
    engineRef.current?.stage.resetLane();
    engineRef.current?.damageTracker.reset();
  };

  const handleSelectInspectorClip = (clip: PlayerActionState) => {
    setSelectedInspectorClip(clip);
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('input:select_preview_clip', { clip });
  };

  const handleSelectInspectorFrame = (clip: PlayerActionState, frameIndex: number) => {
    setSelectedInspectorClip(clip);
    setPaused(true);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: true });
    engineRef.current?.bus.emit('input:select_preview_clip', { clip, frameIndex });
  };

  const handleApplySettings = (next: RuntimeGameConfig) => {
    applyRuntimeConfig(next);
    engineRef.current?.bus.emit('settings:updated', {});
  };

  const handleSetAsDefaultSettings = (next: RuntimeGameConfig) => {
    const saved = saveAsDefaultRuntimeConfig(next);
    engineRef.current?.bus.emit('settings:updated', {});
    return saved;
  };

  const handleResetSettings = () => {
    const restored = resetRuntimeConfigToDefaults();
    engineRef.current?.bus.emit('settings:updated', {});
    return restored;
  };

  const handleResetFactorySettings = () => {
    const restored = resetRuntimeConfigToFactoryDefaults();
    engineRef.current?.bus.emit('settings:updated', {});
    return restored;
  };

  return {
    selectedInspectorClip,
    autoFire,
    noCooldown,
    paused,
    muted,
    isDefeated,
    markDefeated,
    handleTriggerAction,
    handleToggleAutoFire,
    handleToggleNoCooldown,
    handleTogglePause,
    handleToggleMute,
    handleSelectMap,
    handleReviveOrReset,
    handleSelectInspectorClip,
    handleSelectInspectorFrame,
    handleApplySettings,
    handleSetAsDefaultSettings,
    handleResetSettings,
    handleResetFactorySettings,
  };
}
