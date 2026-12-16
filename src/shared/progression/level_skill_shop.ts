import { runtimeConfig } from '../runtime_config';
import type { HeroClass, PersonalPassiveId, TeamPassiveId } from '../types';
import {
  MAX_SKILL_LEVEL,
  getHeroSkillUpgradeCost,
  getPersonalPassiveUpgradeCost,
  getTeamPassiveUpgradeCost,
} from './skill_scaling';

export type SkillOfferCategory = 'hero_skill' | 'personal_passive' | 'team_passive';

export interface SkillOfferOption {
  id: string;
  category: SkillOfferCategory;
  heroId: string;
  key: string;
  label: string;
  description: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: number;
  costCopper: number;
}

export interface PendingSkillOffer {
  offerId: string;
  heroId: string;
  heroClass: HeroClass;
  heroLevel: number;
  options: SkillOfferOption[];
}

const TEAM_PASSIVE_IDS: readonly TeamPassiveId[] = ['cook', 'insurance', 'rich', 'heal', 'shield'];
const PERSONAL_PASSIVE_IDS: readonly PersonalPassiveId[] = ['damage', 'speed', 'reloading', 'ammo'];

function shuffleOptions<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildEligibleSkillPool(params: {
  heroId: string;
  heroClass: HeroClass;
  usesAmmo: boolean;
  skillLevels: Readonly<Record<string, number>>;
  personalPassives: Readonly<Record<PersonalPassiveId, number>>;
  teamPassives: Readonly<Record<TeamPassiveId, number>>;
}): SkillOfferOption[] {
  const { heroId, heroClass, usesAmmo, skillLevels, personalPassives, teamPassives } = params;
  const pool: SkillOfferOption[] = [];

  for (const [skillKey, cfg] of Object.entries(runtimeConfig[heroClass].skills)) {
    const currentLevel = skillLevels[skillKey] ?? 1;
    if (currentLevel >= MAX_SKILL_LEVEL) continue;
    pool.push({
      id: `hero:${skillKey}`,
      category: 'hero_skill',
      heroId,
      key: skillKey,
      label: cfg.label,
      description: `+10% chỉ số kỹ năng (${100 + (currentLevel - 1) * 10}% -> ${100 + currentLevel * 10}%)`,
      currentLevel,
      nextLevel: currentLevel + 1,
      maxLevel: MAX_SKILL_LEVEL,
      costCopper: getHeroSkillUpgradeCost(currentLevel),
    });
  }

  for (const passiveId of PERSONAL_PASSIVE_IDS) {
    const meta = runtimeConfig.passives.personal[passiveId];
    if (meta.ammoOnly && !usesAmmo) continue;
    const currentLevel = personalPassives[passiveId] ?? 0;
    if (currentLevel >= MAX_SKILL_LEVEL) continue;
    pool.push({
      id: `personal:${passiveId}`,
      category: 'personal_passive',
      heroId,
      key: passiveId,
      label: meta.label,
      description: meta.description,
      currentLevel,
      nextLevel: currentLevel + 1,
      maxLevel: MAX_SKILL_LEVEL,
      costCopper: getPersonalPassiveUpgradeCost(passiveId, currentLevel),
    });
  }

  for (const passiveId of TEAM_PASSIVE_IDS) {
    const meta = runtimeConfig.passives.team[passiveId];
    const currentLevel = teamPassives[passiveId] ?? (passiveId === 'shield' ? 0 : 1);
    if (currentLevel >= MAX_SKILL_LEVEL) continue;
    pool.push({
      id: `team:${passiveId}`,
      category: 'team_passive',
      heroId,
      key: passiveId,
      label: `${meta.label} (Team)`,
      description: meta.description,
      currentLevel,
      nextLevel: currentLevel + 1,
      maxLevel: MAX_SKILL_LEVEL,
      costCopper: getTeamPassiveUpgradeCost(passiveId, currentLevel),
    });
  }

  return pool;
}

export function rollRandomSkillOffers(
  params: {
    offerId: string;
    heroId: string;
    heroClass: HeroClass;
    heroLevel: number;
    usesAmmo: boolean;
    skillLevels: Readonly<Record<string, number>>;
    personalPassives: Readonly<Record<PersonalPassiveId, number>>;
    teamPassives: Readonly<Record<TeamPassiveId, number>>;
  },
  rng: () => number = Math.random
): PendingSkillOffer | null {
  const pool = buildEligibleSkillPool(params);
  if (pool.length === 0) return null;
  const options = shuffleOptions(pool, rng).slice(0, 3);
  return {
    offerId: params.offerId,
    heroId: params.heroId,
    heroClass: params.heroClass,
    heroLevel: params.heroLevel,
    options,
  };
}
