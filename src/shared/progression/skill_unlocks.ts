import { runtimeConfig } from '../runtime_config';
import type { HeroClass } from '../types';

export const SKILL_UNLOCK_LEVELS: readonly number[] = [2, 4, 6, 8, 10];

export function getHeroActiveSkillKeys(heroClass: HeroClass): string[] {
  return Object.keys(runtimeConfig[heroClass].skills).filter((key) => key !== 'shoot');
}

export function getHeroSkillUnlockLevel(heroClass: HeroClass, skillKey: string): number {
  if (skillKey === 'shoot' || (heroClass === 'monk' && skillKey === 'monk_heal_single')) return 1;
  const activeKeys = getHeroActiveSkillKeys(heroClass);
  const idx = activeKeys.indexOf(skillKey);
  if (idx < 0) return 1;
  return SKILL_UNLOCK_LEVELS[idx] ?? 10;
}

export function isHeroSkillUnlocked(
  heroClass: HeroClass,
  skillKey: string,
  heroLevel: number
): boolean {
  return heroLevel >= getHeroSkillUnlockLevel(heroClass, skillKey);
}

export function getMaxHeroSkillUnlockLevel(heroClass: HeroClass): number {
  const activeCount = getHeroActiveSkillKeys(heroClass).length;
  if (activeCount <= 0) return 1;
  return SKILL_UNLOCK_LEVELS[Math.min(activeCount, SKILL_UNLOCK_LEVELS.length) - 1] ?? 10;
}

export function hasUnlockedAllActiveSkills(heroClass: HeroClass, heroLevel: number): boolean {
  return heroLevel >= getMaxHeroSkillUnlockLevel(heroClass);
}

export function createInitialHeroSkillLevels(heroClass: HeroClass): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const key of Object.keys(runtimeConfig[heroClass].skills)) {
    levels[key] = 1;
  }
  return levels;
}
