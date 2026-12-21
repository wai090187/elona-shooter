import combatStats from './stats.json';

type DefaultProjectileMap = Record<
  string,
  { hitRadius?: number; splashRadius?: number; maxRange?: number }
>;

const DEFAULT_PROJECTILES = combatStats.projectiles as DefaultProjectileMap;

export function clampFxScale(ratio: number, min = 0.35, max = 3.5): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  return Math.max(min, Math.min(max, ratio));
}

export function getProjectileHitScale(
  projType: string,
  hitRadius: number,
  min = 0.35,
  max = 3.5
): number {
  const base = DEFAULT_PROJECTILES[projType]?.hitRadius;
  if (typeof base !== 'number' || base <= 0 || !Number.isFinite(hitRadius) || hitRadius <= 0) {
    return 1;
  }
  return clampFxScale(hitRadius / base, min, max);
}

export function getEffectRadiusScale(
  projType: string,
  radius: number | undefined,
  fallbackBase: number,
  min = 0.35,
  max = 3.5
): number {
  if (typeof radius !== 'number' || !Number.isFinite(radius) || radius <= 0) {
    return 1;
  }
  const base =
    DEFAULT_PROJECTILES[projType]?.splashRadius ??
    DEFAULT_PROJECTILES[projType]?.hitRadius ??
    fallbackBase;
  if (base <= 0) return 1;
  return clampFxScale(radius / base, min, max);
}
