import type { DamageType, TargetSnapshot } from '../../shared/types';
import { emitTargetProjectileHit, getTargetCapsule } from './combat_geometry';
import type { InstantSkillContext } from './combat_instant_skills';
import type { ProjectileStatEntry, SpawnProjectilePayload } from './combat_types';

export function resolveChainHit(
  ctx: InstantSkillContext,
  payload: SpawnProjectilePayload,
  stat: ProjectileStatEntry,
  damageType: DamageType,
  critChancePercent: number,
  critDamagePercent: number
): void {
  const aliveTargets = ctx.targets.filter((t) => t.alive && !t.stealthed);
  const maxTargets = Math.max(1, payload.chainCount ?? stat.pierce ?? 5);
  const bounceRange = Math.max(40, stat.hitRadius);
  const chainPoints: Array<{ x: number; y: number }> = [{ x: payload.x, y: payload.y }];

  if (aliveTargets.length === 0) {
    chainPoints.push({ x: payload.aimX, y: payload.aimY });
    ctx.pushEffect({
      id: ctx.allocId(),
      type: 'mage_lightning_chain',
      x: payload.x,
      y: payload.y,
      direction: payload.direction,
      radius: stat.hitRadius,
      chainPoints,
      age: 0,
      lifetime: stat.lifetime || 0.65,
    });
    return;
  }

  const hitIds = new Set<number>();
  let firstTarget: TargetSnapshot | null = null;
  let bestFirstDist = Infinity;
  for (const target of aliveTargets) {
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, payload.aimY));
    const d = Math.hypot(target.x - payload.aimX, clampedY - payload.aimY);
    if (d < bestFirstDist) {
      bestFirstDist = d;
      firstTarget = target;
    }
  }

  const baseDamage = payload.damage || stat.damage;
  let currentTarget = firstTarget;
  while (currentTarget && hitIds.size < maxTargets) {
    hitIds.add(currentTarget.id);
    const cap = getTargetCapsule(currentTarget);
    chainPoints.push({ x: currentTarget.x, y: cap.centerY });
    emitTargetProjectileHit({
      bus: ctx.bus,
      target: currentTarget,
      centerY: cap.centerY,
      attackerId: payload.attackerId,
      baseDamage,
      damageType,
      projectileType: payload.projectileType,
      critChancePercent,
      critDamagePercent,
      direction: payload.direction,
      allocId: ctx.allocId,
      pushEffect: ctx.pushEffect,
    });
    if (hitIds.size >= maxTargets) break;
    let nextTarget: TargetSnapshot | null = null;
    let bestNextDist = bounceRange;
    for (const candidate of aliveTargets) {
      if (hitIds.has(candidate.id)) continue;
      const candCap = getTargetCapsule(candidate);
      const dist = Math.hypot(candidate.x - currentTarget.x, candCap.centerY - cap.centerY);
      if (dist <= bestNextDist) {
        bestNextDist = dist;
        nextTarget = candidate;
      }
    }
    currentTarget = nextTarget;
  }

  ctx.pushEffect({
    id: ctx.allocId(),
    type: 'mage_lightning_chain',
    x: payload.x,
    y: payload.y,
    direction: payload.direction,
    radius: stat.hitRadius,
    chainPoints,
    age: 0,
    lifetime: stat.lifetime || 0.65,
  });
}
