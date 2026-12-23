import { runtimeConfig, type SkillAudioConfig } from '../../shared/runtime_config';
import type { ProjectileKind } from '../../shared/types';
import { SKILL_DEFAULT_AUDIO_MAP, type SkillDefaultAudioSpec } from './audio_assets';

const HERO_KEYS = ['archer', 'gunner', 'swordman', 'monk', 'mage', 'paladin'] as const;

export interface ResolvedSkillAudio {
  defaultSpec: SkillDefaultAudioSpec;
  config?: SkillAudioConfig;
  volumeMultiplier: number;
  effectiveVolume: number;
  customAudioId?: string;
  trimStartSec?: number;
  trimEndSec?: number;
}

export function findSkillAudioConfig(kind: ProjectileKind): SkillAudioConfig | undefined {
  for (const heroKey of HERO_KEYS) {
    const skills = runtimeConfig[heroKey].skills;
    for (const skill of Object.values(skills)) {
      if (skill.projectileType === kind) {
        return skill.audio;
      }
    }
  }
  return undefined;
}

export function resolveSkillAudioPlayback(kind: ProjectileKind): ResolvedSkillAudio {
  const defaultSpec = SKILL_DEFAULT_AUDIO_MAP[kind] ?? { baseVolume: 0.5, debounceMs: 90 };
  const config = findSkillAudioConfig(kind);
  const volumePercent = Math.max(0, Math.min(200, config?.volumePercent ?? 100));
  const volumeMultiplier = volumePercent / 100;
  const customAudioId = config?.customAudioId;
  const baseVol = customAudioId ? 0.65 : defaultSpec.baseVolume;
  return {
    defaultSpec,
    config,
    volumeMultiplier,
    effectiveVolume: Math.max(0, Math.min(2, baseVol * volumeMultiplier)),
    customAudioId,
    trimStartSec: config?.trimStartSec,
    trimEndSec: config?.trimEndSec,
  };
}

export function collectConfiguredCustomAudioIds(): string[] {
  const ids = new Set<string>();
  for (const heroKey of HERO_KEYS) {
    for (const skill of Object.values(runtimeConfig[heroKey].skills)) {
      if (skill.audio?.customAudioId) {
        ids.add(skill.audio.customAudioId);
      }
    }
  }
  const victoryId = runtimeConfig.castle?.victoryAudio?.customAudioId;
  if (victoryId) ids.add(victoryId);
  return Array.from(ids);
}
