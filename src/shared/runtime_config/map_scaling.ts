import type { EnemyStats } from '../types';
import type { TierScalingConfig } from './types';

export function computeMapScalingBrackets(mapNumber: number, intervalMaps: number): number {
  const safeMap = Math.max(1, Math.floor(mapNumber));
  const safeInterval = Math.max(1, Math.round(intervalMaps));
  return Math.floor((safeMap - 1) / safeInterval);
}

export function computeMapScaledStat(
  baseValue: number,
  percentPerBracket: number,
  brackets: number
): number {
  if (baseValue <= 0 || brackets <= 0 || percentPerBracket <= 0) return baseValue;
  const factor = 1 + (Math.max(0, percentPerBracket) / 100) * brackets;
  return Math.max(1, Math.ceil(baseValue * factor - 1e-9));
}

export function resolveMapScaledEnemyStats(
  stats: EnemyStats,
  mapNumber: number,
  scaling: Pick<
    TierScalingConfig,
    'mapScalingInterval' | 'mapMonsterHpPercent' | 'mapMonsterDamagePercent' | 'mapMonsterSpeedPercent'
  >
): { maxHp: number; damage: number; speed: number } {
  const brackets = computeMapScalingBrackets(mapNumber, scaling.mapScalingInterval);
  if (brackets <= 0) {
    return { maxHp: stats.maxHp, damage: stats.damage, speed: stats.speed };
  }
  return {
    maxHp: computeMapScaledStat(stats.maxHp, scaling.mapMonsterHpPercent, brackets),
    damage: computeMapScaledStat(stats.damage, scaling.mapMonsterDamagePercent, brackets),
    speed: computeMapScaledStat(stats.speed, scaling.mapMonsterSpeedPercent, brackets),
  };
}
