import { runtimeConfig } from '../runtime_config';
import type { PersonalPassiveId, TeamPassiveId } from '../types';

export const MAX_SKILL_LEVEL = 10;
export const SKILL_STAT_STEP_PERCENT = 10;
export const TEAM_PASSIVE_IDS: readonly TeamPassiveId[] = [
  'cook', 'insurance', 'rich', 'heal', 'shield', 'focus', 'defender', 'threat', 'reflect',
];
export const INITIAL_TEAM_PASSIVE_RANKS: Record<TeamPassiveId, number> = {
  cook: 1, insurance: 1, rich: 1, heal: 1, shield: 0, focus: 0, defender: 0, threat: 0, reflect: 0,
};

export function getInitialTeamPassiveRank(passiveId: TeamPassiveId): number {
  return INITIAL_TEAM_PASSIVE_RANKS[passiveId] ?? 0;
}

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
  const baseRank = getInitialTeamPassiveRank(passiveId);
  return meta.baseCostCopper + Math.max(0, rank - baseRank) * (meta.costStepCopper ?? 10);
}

export function getPersonalPassiveUpgradeCost(
  passiveId: PersonalPassiveId,
  currentRank: number
): number {
  const meta = runtimeConfig.passives.personal[passiveId];
  return meta.baseCostCopper + currentRank * (meta.costStepCopper ?? 10);
}
