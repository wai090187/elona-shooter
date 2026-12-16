import { computeUnitScore } from '../../shared/actor_factory';
import { runtimeConfig } from '../../shared/runtime_config';
import type { BossKind, EnemyKind, EnemyStats, RegularEnemyKind } from '../../shared/types';

export interface RankedUnitTier<K extends EnemyKind> {
  kind: K;
  displayName: string;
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
  return (Object.values(runtimeConfig.monsters) as EnemyStats[])
    .map((s) => ({
      kind: s.id as RegularEnemyKind,
      displayName: s.displayName,
      maxHp: s.maxHp,
      damage: s.damage,
      score: computeUnitScore(s.maxHp, s.damage),
    }))
    .sort((a, b) => a.score - b.score);
}

export function getBossTiers(): RankedUnitTier<BossKind>[] {
  return (Object.values(runtimeConfig.bosses) as EnemyStats[])
    .map((s) => ({
      kind: s.id as BossKind,
      displayName: s.displayName,
      maxHp: s.maxHp,
      damage: s.damage,
      score: computeUnitScore(s.maxHp, s.damage),
    }))
    .sort((a, b) => a.score - b.score);
}

export function computeMonsterTierHp(prevTierHp: number, tierIndex: number): number {
  if (tierIndex <= 0) return prevTierHp;
  return Math.round(prevTierHp * 1.2);
}

export function computeBossTierHp(prevTierHp: number, tierIndex: number): number {
  if (tierIndex <= 0) return prevTierHp;
  return Math.round(prevTierHp * 1.5 + tierIndex * 30);
}

export const TOTAL_MAPS = runtimeConfig.progression.totalMaps;

export function generateMapPlan(mapNumber: number): MapPlan {
  const clampedMap = Math.max(1, Math.min(TOTAL_MAPS, Math.floor(mapNumber)));
  const { baseMonsterCount, mapGrowthPercent, fixedPhasesPerMap, bossEveryMaps } =
    runtimeConfig.progression;

  const totalRegularCount = Math.round(
    baseMonsterCount * (1 + (clampedMap - 1) * (mapGrowthPercent / 100))
  );

  const regularTiers = getRegularEnemyTiers();
  const bossTiers = getBossTiers();
  const unlockedCount = Math.min(clampedMap, regularTiers.length);
  const unlockedRegularKinds = regularTiers.slice(0, unlockedCount).map((t) => t.kind);

  let bossKind: BossKind | null = null;
  if (clampedMap % bossEveryMaps === 0) {
    const bossIndex = Math.floor(clampedMap / bossEveryMaps) - 1;
    bossKind = bossTiers[bossIndex]?.kind ?? null;
  }

  const phaseCount = Math.max(1, fixedPhasesPerMap ?? 3);
  const basePerPhase = Math.floor(totalRegularCount / phaseCount);
  const remainder = totalRegularCount % phaseCount;

  const phases: PhasePlan[] = [];
  for (let i = 0; i < phaseCount; i++) {
    const count = basePerPhase + (i < remainder ? 1 : 0);
    const isFinalPhase = i === phaseCount - 1;
    phases.push({
      phaseIndex: i,
      regularCount: count,
      bossKind: isFinalPhase ? bossKind : null,
    });
  }

  return {
    mapNumber: clampedMap,
    totalRegularCount,
    unlockedRegularKinds,
    bossKind,
    phases,
  };
}

export function buildAll20Maps(): MapPlan[] {
  const maps: MapPlan[] = [];
  for (let m = 1; m <= TOTAL_MAPS; m++) {
    maps.push(generateMapPlan(m));
  }
  return maps;
}

export function rollPhaseSpawnQueue(
  phase: PhasePlan,
  unlockedRegularKinds: readonly RegularEnemyKind[]
): EnemyKind[] {
  const queue: EnemyKind[] = [];
  for (let i = 0; i < phase.regularCount; i++) {
    const pick = unlockedRegularKinds[Math.floor(Math.random() * unlockedRegularKinds.length)];
    queue.push(pick);
  }
  if (phase.bossKind) {
    queue.push(phase.bossKind);
  }
  return queue;
}
