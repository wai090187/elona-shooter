import type { DamageType } from './types';

export function rollDodge(
  dodgeChancePercent: number | undefined,
  damageType: DamageType | undefined,
  rng: () => number = Math.random
): boolean {
  if (damageType === 'magic') return false;
  const chance = Math.max(0, Math.min(100, dodgeChancePercent ?? 0));
  if (chance <= 0) return false;
  return rng() * 100 < chance;
}
