import { computeUnitScore } from '../../shared/actor_factory';
import { MONSTER_TIER_ORDER, getMonsterTier, runtimeConfig } from '../../shared/runtime_config';
import type { BossKind, EnemyKind, EnemyStats, RegularEnemyKind } from '../../shared/types';

export interface RankedUnitTier<K extends EnemyKind> {
  kind: K;
  displayName: string;
  tier: number;
  maxHp: number;
  damage: number;
  score: number;
}

export interface PhasePlan {
  phaseIndex: number;
  regularCount: number;
  bossKind: BossKind | null;
}

export interface MapPlan {
  mapNumber: number;
  totalRegularCount: number;
  unlockedRegularKinds: RegularEnemyKind[];
  bossKind: BossKind | null;
  phases: PhasePlan[];
}

export {
  breakdownCurrency,
  computeDropCopper,
  computeExpReward,
  formatCurrencyDrop,
  nextLevelExpRequirement,
  type CurrencyBreakdown,
} from './stage_rewards';

export function getRegularEnemyTiers(): RankedUnitTier<RegularEnemyKind>[] {
  const maxTiers = runtimeConfig.scaling.maxMonsterTiers ?? 20;
  return (Object.values(runtimeConfig.monsters) as EnemyStats[])
    .map((s) => {
      const kind = s.id as RegularEnemyKind;
      return {
        kind,
        displayName: s.displayName,
        tier: getMonsterTier(s, kind, maxTiers),
        maxHp: s.maxHp,
        damage: s.damage,
        score: computeUnitScore(s.maxHp, s.damage),
      };
    })
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const idxDiff = MONSTER_TIER_ORDER.indexOf(a.kind) - MONSTER_TIER_ORDER.indexOf(b.kind);
      return idxDiff !== 0 ? idxDiff : a.score - b.score;
    });
}

export function getBossTiers(): RankedUnitTier<BossKind>[] {
  return (Object.values(runtimeConfig.bosses) as EnemyStats[])
    .map((s, idx) => ({
      kind: s.id as BossKind,
      displayName: s.displayName,
      tier: s.tier ?? idx + 1,
      maxHp: s.maxHp,
      damage: s.damage,
      score: computeUnitScore(s.maxHp, s.damage),
    }))
    .sort((a, b) => a.score - b.score);
}

export function computeMonsterTierHp(prevTierHp: number, tierIndex: number): number {
  return tierIndex <= 0 ? prevTierHp : Math.round(prevTierHp * 1.2);
}

export function computeBossTierHp(prevTierHp: number, tierIndex: number): number {
  return tierIndex <= 0 ? prevTierHp : Math.round(prevTierHp * 1.5 + tierIndex * 30);
}

export const TOTAL_MAPS = runtimeConfig.progression.totalMaps;

export function generateMapPlan(mapNumber: number): MapPlan {
  const totalMaps = Math.max(1, runtimeConfig.progression.totalMaps || TOTAL_MAPS);
  const clampedMap = Math.max(1, Math.min(totalMaps, Math.floor(mapNumber)));
  const { baseMonsterCount, mapGrowthPercent, fixedPhasesPerMap, bossEveryMaps } = runtimeConfig.progression;
  const totalRegularCount = Math.round(baseMonsterCount * (1 + (clampedMap - 1) * (mapGrowthPercent / 100)));
  const regularTiers = getRegularEnemyTiers();
  const bossTiers = getBossTiers();
  const eligible = regularTiers.filter((t) => t.tier <= clampedMap);
  const unlockedRegularKinds = (eligible.length > 0 ? eligible : regularTiers.slice(0, 1)).map((t) => t.kind);
  const bossKind =
    clampedMap % bossEveryMaps === 0 ? bossTiers[Math.floor(clampedMap / bossEveryMaps) - 1]?.kind ?? null : null;

  const phaseCount = Math.max(1, fixedPhasesPerMap ?? 3);
  const basePerPhase = Math.floor(totalRegularCount / phaseCount);
  const remainder = totalRegularCount % phaseCount;
  const phases: PhasePlan[] = Array.from({ length: phaseCount }, (_, i) => ({
    phaseIndex: i,
    regularCount: basePerPhase + (i < remainder ? 1 : 0),
    bossKind: i === phaseCount - 1 ? bossKind : null,
  }));

  return { mapNumber: clampedMap, totalRegularCount, unlockedRegularKinds, bossKind, phases };
}

export function buildAll20Maps(): MapPlan[] {
  return Array.from({ length: TOTAL_MAPS }, (_, idx) => generateMapPlan(idx + 1));
}

export function rollPhaseSpawnQueue(
  phase: PhasePlan,
  unlockedRegularKinds: readonly RegularEnemyKind[]
): EnemyKind[] {
  const queue: EnemyKind[] = [];
  for (let i = 0; i < phase.regularCount; i++) {
    queue.push(unlockedRegularKinds[Math.floor(Math.random() * unlockedRegularKinds.length)]);
  }
  if (phase.bossKind) queue.push(phase.bossKind);
  return queue;
}
