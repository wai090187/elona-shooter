import { BOSS_TIER_ORDER, MONSTER_TIER_ORDER } from './defaults';
import type { RuntimeGameConfig } from './types';

export function recalculateMonsterTierHps(
  config: RuntimeGameConfig,
  baseHp: number,
  growthPercent: number
): RuntimeGameConfig {
  const safeBase = Math.max(1, Math.round(baseHp));
  const safeGrowth = Math.max(0, growthPercent);
  const nextMonsters = { ...config.monsters };
  let prevHp = safeBase;

  MONSTER_TIER_ORDER.forEach((kind, index) => {
    const hp =
      index === 0 ? safeBase : Math.max(1, Math.round(prevHp * (1 + safeGrowth / 100)));
    prevHp = hp;
    nextMonsters[kind] = {
      ...nextMonsters[kind],
      maxHp: hp,
    };
  });

  return {
    ...config,
    scaling: {
      ...config.scaling,
      monsterBaseHp: safeBase,
      monsterTierGrowthPercent: safeGrowth,
    },
    monsters: nextMonsters,
  };
}

export function recalculateBossTierHps(
  config: RuntimeGameConfig,
  baseHp: number,
  growthPercent: number,
  flatBonus: number
): RuntimeGameConfig {
  const safeBase = Math.max(1, Math.round(baseHp));
  const safeGrowth = Math.max(0, growthPercent);
  const safeBonus = Math.max(0, Math.round(flatBonus));
  const nextBosses = { ...config.bosses };
  let prevHp = safeBase;

  BOSS_TIER_ORDER.forEach((kind, index) => {
    const hp =
      index === 0
        ? safeBase
        : Math.max(1, Math.round(prevHp * (1 + safeGrowth / 100) + index * safeBonus));
    prevHp = hp;
    nextBosses[kind] = {
      ...nextBosses[kind],
      maxHp: hp,
    };
  });

  return {
    ...config,
    scaling: {
      ...config.scaling,
      bossBaseHp: safeBase,
      bossTierGrowthPercent: safeGrowth,
      bossTierFlatBonus: safeBonus,
    },
    bosses: nextBosses,
  };
}
