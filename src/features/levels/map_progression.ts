import ghostBladeStats from '../bosses/ghost_blade/stats.json';
import slimeBossStats from '../bosses/slime_boss/stats.json';
import birdStats from '../enemies/bird/stats.json';
import goblinStats from '../enemies/goblin/stats.json';
import monkeyStats from '../enemies/monkey_thrower/stats.json';
import mousePikeStats from '../enemies/mouse_pike/stats.json';
import slimeStats from '../enemies/slime/stats.json';
import whiteBearStats from '../enemies/white_bear/stats.json';
import levelStats from './stats.json';
import { computeUnitScore } from '../../shared/actor_factory';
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

export interface CurrencyBreakdown {
  totalCopper: number;
  gold: number;
  silver: number;
  copper: number;
}

const RAW_REGULAR_STATS = [
  mousePikeStats,
  goblinStats,
  birdStats,
  monkeyStats,
  slimeStats,
  whiteBearStats,
] as EnemyStats[];

const RAW_BOSS_STATS = [slimeBossStats, ghostBladeStats] as EnemyStats[];

export const REGULAR_ENEMY_TIERS: readonly RankedUnitTier<RegularEnemyKind>[] = RAW_REGULAR_STATS
  .map((s) => ({
    kind: s.id as RegularEnemyKind,
    displayName: s.displayName,
    maxHp: s.maxHp,
    damage: s.damage,
    score: computeUnitScore(s.maxHp, s.damage),
  }))
  .sort((a, b) => a.score - b.score);

export function computeBossTierHp(prevTierHp: number, tierIndex: number): number {
  if (tierIndex <= 0) return prevTierHp;
  return Math.round(prevTierHp * 1.5 + tierIndex * 30);
}

export const BOSS_BASE_HP = slimeBossStats.maxHp;

export const BOSS_TIERS: readonly RankedUnitTier<BossKind>[] = RAW_BOSS_STATS
  .map((s) => ({
    kind: s.id as BossKind,
    displayName: s.displayName,
    maxHp: s.maxHp,
    damage: s.damage,
    score: computeUnitScore(s.maxHp, s.damage),
  }))
  .sort((a, b) => a.score - b.score);

export const TOTAL_MAPS = levelStats.progression.totalMaps;

export function generateMapPlan(mapNumber: number): MapPlan {
  const clampedMap = Math.max(1, Math.min(TOTAL_MAPS, Math.floor(mapNumber)));
  const { baseMonsterCount, mapGrowthPercent, fixedPhasesPerMap, bossEveryMaps } =
    levelStats.progression;

  const totalRegularCount = Math.round(
    baseMonsterCount * (1 + (clampedMap - 1) * (mapGrowthPercent / 100))
  );

  const unlockedCount = Math.min(clampedMap, REGULAR_ENEMY_TIERS.length);
  const unlockedRegularKinds = REGULAR_ENEMY_TIERS.slice(0, unlockedCount).map((t) => t.kind);

  let bossKind: BossKind | null = null;
  if (clampedMap % bossEveryMaps === 0) {
    const bossIndex = Math.floor(clampedMap / bossEveryMaps) - 1;
    bossKind = BOSS_TIERS[bossIndex]?.kind ?? null;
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

export function computeExpReward(score: number): number {
  return Math.ceil(score / 10);
}

export function nextLevelExpRequirement(currentExpRequirement: number, growthPercent = 10): number {
  return Math.round(currentExpRequirement * (1 + growthPercent / 100));
}

export function computeDropCopper(score: number): number {
  return Math.ceil(score / 2);
}

export function breakdownCurrency(totalCopper: number): CurrencyBreakdown {
  const safeTotal = Math.max(0, Math.floor(totalCopper));
  const gold = Math.floor(safeTotal / 100);
  const silver = Math.floor((safeTotal % 100) / 10);
  const copper = safeTotal % 10;
  return { totalCopper: safeTotal, gold, silver, copper };
}

export function formatCurrencyDrop(copperAmount: number): string {
  const { gold, silver, copper } = breakdownCurrency(copperAmount);
  const parts: string[] = [];
  if (gold > 0) parts.push(`${gold}V`);
  if (silver > 0) parts.push(`${silver}B`);
  if (copper > 0 || parts.length === 0) parts.push(`${copper}Đ`);
  return `+${parts.join(' ')}`;
}
