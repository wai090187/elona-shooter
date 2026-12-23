import type { RefObject } from 'react';
import type { GameEngineInstance } from './engine_types';
import {
  applyRuntimeConfig,
  resetRuntimeConfigToDefaults,
  resetRuntimeConfigToFactoryDefaults,
  saveAsDefaultRuntimeConfig,
  type RuntimeGameConfig,
} from '../shared/runtime_config';

export function createSettingsActions(engineRef: RefObject<GameEngineInstance | null>) {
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
    handleApplySettings,
    handleSetAsDefaultSettings,
    handleResetSettings,
    handleResetFactorySettings,
  };
}
