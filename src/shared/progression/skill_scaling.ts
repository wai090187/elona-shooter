import { runtimeConfig } from '../runtime_config';
import type { PersonalPassiveId, TeamPassiveId } from '../types';

export const MAX_SKILL_LEVEL = 10;
export const SKILL_STAT_STEP_PERCENT = 10;

export function clampSkillLevel(skillLevel = 1): number {
  return Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(skillLevel)));
}

export function getSkillLevelMultiplier(skillLevel = 1): number {
  const clamped = clampSkillLevel(skillLevel);
  return 1 + (SKILL_STAT_STEP_PERCENT / 100) * (clamped - 1);
}

export function scaleSkillStatValue(
  baseValue: number | undefined,
  skillLevel = 1,
  cap?: number
): number | undefined {
  if (typeof baseValue !== 'number') return undefined;
  const scaled = baseValue * getSkillLevelMultiplier(skillLevel);
  return typeof cap === 'number' ? Math.min(cap, scaled) : scaled;
}

export function scaleSkillIntStat(
  baseValue: number | undefined,
  skillLevel = 1,
  cap?: number
): number | undefined {
  const scaled = scaleSkillStatValue(baseValue, skillLevel, cap);
  return typeof scaled === 'number' ? Math.round(scaled) : undefined;
}

export function scaleSkillDurationStat(
  baseValue: number | undefined,
  skillLevel = 1
): number | undefined {
  const scaled = scaleSkillStatValue(baseValue, skillLevel);
  return typeof scaled === 'number' ? Number(scaled.toFixed(2)) : undefined;
}

export function getHeroSkillUpgradeCost(currentLevel: number): number {
  const clamped = clampSkillLevel(currentLevel);
  return 15 + (clamped - 1) * 15;
}

export function getTeamPassiveUpgradeCost(passiveId: TeamPassiveId, rank: number): number {
  const meta = runtimeConfig.passives.team[passiveId];
  const baseRank = passiveId === 'shield' ? 0 : 1;
  return meta.baseCostCopper + Math.max(0, rank - baseRank) * (meta.costStepCopper ?? 10);
}

export function getPersonalPassiveUpgradeCost(
  passiveId: PersonalPassiveId,
  currentRank: number
): number {
  const meta = runtimeConfig.passives.personal[passiveId];
  return meta.baseCostCopper + currentRank * (meta.costStepCopper ?? 10);
}
