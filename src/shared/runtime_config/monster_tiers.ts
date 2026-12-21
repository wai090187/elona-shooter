import type { RegularEnemyKind } from '../types';
import { DEFAULT_MONSTER_TIERS, MONSTER_TIER_ORDER } from './defaults';
import type { RuntimeGameConfig } from './types';

export function clampMaxMonsterTiers(maxTiers: number): number {
  return Math.max(1, Math.min(100, Math.round(Number.isFinite(maxTiers) ? maxTiers : 20)));
}

export function getMonsterTier(
  monster: Pick<RuntimeGameConfig['monsters'][RegularEnemyKind], 'tier'>,
  kind: RegularEnemyKind,
  maxTiers = 100
): number {
  const raw =
    typeof monster.tier === 'number' && Number.isFinite(monster.tier)
      ? Math.round(monster.tier)
      : DEFAULT_MONSTER_TIERS[kind];
  return Math.max(1, Math.min(clampMaxMonsterTiers(maxTiers), raw));
}

export function computeMonsterHpForTier(
  tier: number,
  baseHp: number,
  growthPercent: number
): number {
  let hp = Math.max(1, Math.round(baseHp));
  const safeGrowth = Math.max(0, growthPercent);
  const safeTier = Math.max(1, Math.round(tier));
  for (let t = 2; t <= safeTier; t++) {
    hp = Math.max(1, Math.round(hp * (1 + safeGrowth / 100)));
  }
  return hp;
}

export function getSortedMonsterKindsByTier(config: RuntimeGameConfig): RegularEnemyKind[] {
  const maxTiers = clampMaxMonsterTiers(config.scaling.maxMonsterTiers ?? 20);
  return [...MONSTER_TIER_ORDER].sort((a, b) => {
    const tierDiff =
      getMonsterTier(config.monsters[a], a, maxTiers) -
      getMonsterTier(config.monsters[b], b, maxTiers);
    if (tierDiff !== 0) return tierDiff;
    return MONSTER_TIER_ORDER.indexOf(a) - MONSTER_TIER_ORDER.indexOf(b);
  });
}

export function recalculateMonsterTierHps(
  config: RuntimeGameConfig,
  baseHp: number,
  growthPercent: number
): RuntimeGameConfig {
  const safeBase = Math.max(1, Math.round(baseHp));
  const safeGrowth = Math.max(0, growthPercent);
  const maxTiers = clampMaxMonsterTiers(config.scaling.maxMonsterTiers ?? 20);
  const nextMonsters = { ...config.monsters };

  for (const kind of MONSTER_TIER_ORDER) {
    const current = nextMonsters[kind];
    const tier = getMonsterTier(current, kind, maxTiers);
    nextMonsters[kind] = {
      ...current,
      tier,
      maxHp: current.manualMaxHp
        ? current.maxHp
        : computeMonsterHpForTier(tier, safeBase, safeGrowth),
    };
  }

  return {
    ...config,
    scaling: {
      ...config.scaling,
      maxMonsterTiers: maxTiers,
      monsterBaseHp: safeBase,
      monsterTierGrowthPercent: safeGrowth,
    },
    monsters: nextMonsters,
  };
}

export function updateMonsterTier(
  config: RuntimeGameConfig,
  kind: RegularEnemyKind,
  nextTier: number
): RuntimeGameConfig {
  const maxTiers = clampMaxMonsterTiers(config.scaling.maxMonsterTiers ?? 20);
  const tier = Math.max(1, Math.min(maxTiers, Math.round(nextTier)));
  const current = config.monsters[kind];
  const nextHp = current.manualMaxHp
    ? current.maxHp
    : computeMonsterHpForTier(
        tier,
        config.scaling.monsterBaseHp,
        config.scaling.monsterTierGrowthPercent
      );
  return {
    ...config,
    monsters: {
      ...config.monsters,
      [kind]: { ...current, tier, maxHp: nextHp },
    },
  };
}

export function resetMonsterHpToTier(
  config: RuntimeGameConfig,
  kind: RegularEnemyKind
): RuntimeGameConfig {
  const maxTiers = clampMaxMonsterTiers(config.scaling.maxMonsterTiers ?? 20);
  const current = config.monsters[kind];
  const tier = getMonsterTier(current, kind, maxTiers);
  return {
    ...config,
    monsters: {
      ...config.monsters,
      [kind]: {
        ...current,
        tier,
        manualMaxHp: false,
        maxHp: computeMonsterHpForTier(
          tier,
          config.scaling.monsterBaseHp,
          config.scaling.monsterTierGrowthPercent
        ),
      },
    },
  };
}

export function setMaxMonsterTiers(
  config: RuntimeGameConfig,
  nextMaxTiers: number
): RuntimeGameConfig {
  const maxTiers = clampMaxMonsterTiers(nextMaxTiers);
  return recalculateMonsterTierHps(
    { ...config, scaling: { ...config.scaling, maxMonsterTiers: maxTiers } },
    config.scaling.monsterBaseHp,
    config.scaling.monsterTierGrowthPercent
  );
}
