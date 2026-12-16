import levelStats from '../levels/stats.json';
import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import type { DamageType, FacingDirection, ProjectileKind, TargetSnapshot } from '../../shared/types';
import type { ActiveEffect, ActiveProjectile } from './combat_types';

export function isAirborneTarget(target: TargetSnapshot): boolean {
  return target.hoverHeight >= 60 || target.kind === 'bird' || target.kind === 'bird_big';
}

export function clampGroundY(y: number): number {
  return Math.max(levelStats.laneTopY, Math.min(levelStats.laneBottomY, y));
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function getTargetCapsule(target: TargetSnapshot): {
  topY: number;
  bottomY: number;
  centerY: number;
} {
  const bottomY = target.y - target.hoverHeight - target.hitboxOffsetY;
  const topY = bottomY - target.hitboxHeight;
  return { topY, bottomY, centerY: (topY + bottomY) * 0.5 };
}

export function segmentToVerticalSegmentDistance(
  tx: number,
  yMin: number,
  yMax: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const minEndpointDist = Math.min(
    pointToSegmentDistance(tx, yMin, ax, ay, bx, by),
    pointToSegmentDistance(tx, yMax, ax, ay, bx, by)
  );
  const dx = bx - ax;
  if (Math.abs(dx) < 1e-6) {
    const segMinY = Math.min(ay, by);
    const segMaxY = Math.max(ay, by);
    if (segMaxY >= yMin && segMinY <= yMax) {
      return Math.min(minEndpointDist, Math.abs(ax - tx));
    }
    return minEndpointDist;
  }
  const tX = Math.max(0, Math.min(1, (tx - ax) / dx));
  const yAtTx = ay + tX * (by - ay);
  if (yAtTx >= yMin && yAtTx <= yMax) {
    return Math.min(minEndpointDist, Math.abs(ax + tX * dx - tx));
  }
  return minEndpointDist;
}

export function rollCritDamage(
  baseDamage: number,
  proj: Pick<ActiveProjectile, 'critChancePercent' | 'critDamagePercent'>
): { finalDamage: number; isCrit: boolean } {
  const isCrit =
    proj.critChancePercent > 0 && Math.random() * 100 < proj.critChancePercent;
  const finalDamage = isCrit
    ? Math.max(1, Math.round((baseDamage * proj.critDamagePercent) / 100))
    : baseDamage;
  return { finalDamage, isCrit };
}

export function emitTargetProjectileHit(params: {
  bus: EventBus;
  target: TargetSnapshot;
  centerY: number;
  attackerId: string;
  baseDamage: number;
  damageType: DamageType;
  projectileType: ProjectileKind;
  critChancePercent: number;
  critDamagePercent: number;
  direction: FacingDirection;
  allocId: () => number;
  pushEffect?: (effect: ActiveEffect) => void;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  freezeDuration?: number;
}): void {
  const {
    bus,
    target,
    centerY,
    attackerId,
    baseDamage,
    damageType,
    projectileType,
    critChancePercent,
    critDamagePercent,
    direction,
    allocId,
    pushEffect,
    knockbackX,
    dotDps,
    dotDuration,
    slowPercent,
    slowDuration,
    freezeDuration,
  } = params;
  const { finalDamage, isCrit } = rollCritDamage(baseDamage, {
    critChancePercent,
    critDamagePercent,
  });
  const adjustedDamage = computeArmorDamage(finalDamage, damageType, target.armorType);
  bus.emit('combat:projectile_hit', {
    targetId: target.id,
    attackerId,
    damage: adjustedDamage,
    damageType,
    damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
    projectileType,
    x: target.x,
    y: centerY,
    isCrit,
    isWeakSpot: isCrit,
    knockbackX: knockbackX && knockbackX > 0 ? knockbackX : undefined,
    dotDps: dotDps && dotDps > 0 ? dotDps : undefined,
    dotDuration: dotDuration && dotDuration > 0 ? dotDuration : undefined,
    slowPercent: slowPercent && slowPercent > 0 ? slowPercent : undefined,
    slowDuration: slowDuration && slowDuration > 0 ? slowDuration : undefined,
    freezeDuration: freezeDuration && freezeDuration > 0 ? freezeDuration : undefined,
  });
  if (isCrit && pushEffect) {
    pushEffect({
      id: allocId(),
      type: 'weak_spot_crit',
      x: target.x,
      y: centerY,
      direction,
      age: 0,
      lifetime: 0.36,
    });
  }
}
