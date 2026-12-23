import {
  emitTargetProjectileHit,
  getTargetCapsule,
  isAirborneTarget,
  segmentToVerticalSegmentDistance,
} from './combat_geometry';
import { detonateArea, type InstantSkillContext } from './combat_instant_skills';
import type { ActiveProjectile } from './combat_types';

export function stepLinearOrFlame(
  ctx: InstantSkillContext,
  proj: ActiveProjectile,
  prevX: number,
  prevY: number
): void {
  const dynamicHitRadius =
    proj.kind === 'flame' ? proj.hitRadius * (0.65 + (proj.age / proj.lifetime) * 0.85) : proj.hitRadius;

  for (const target of ctx.targets) {
    if (!target.alive || proj.hitTargetIds.has(target.id)) continue;
    if (proj.type === 'pala_earth_wave' && (isAirborneTarget(target) || Math.abs(target.y - proj.groundY) > 54)) {
      continue;
    }
    const cap = getTargetCapsule(target);
    const dist = segmentToVerticalSegmentDistance(target.x, cap.topY, cap.bottomY, prevX, prevY, proj.x, proj.y);
    if (dist <= dynamicHitRadius + target.radius) {
      proj.hitTargetIds.add(target.id);
      proj.pierceLeft--;

      emitTargetProjectileHit({
        bus: ctx.bus,
        target,
        centerY: cap.centerY,
        attackerId: proj.attackerId,
        baseDamage: proj.damage,
        damageType: proj.damageType,
        projectileType: proj.type,
        critChancePercent: proj.critChancePercent,
        critDamagePercent: proj.critDamagePercent,
        direction: proj.direction,
        allocId: ctx.allocId,
        pushEffect: ctx.pushEffect,
        knockbackX: proj.knockbackX,
        dotDps: proj.dotDps,
        dotDuration: proj.dotDuration,
        slowPercent: proj.slowPercent,
        slowDuration: proj.slowDuration,
      });

      if (proj.type === 'gun_pierce_small') {
        ctx.pushEffect({
          id: ctx.allocId(),
          type: 'pierce_hit_spark',
          x: target.x,
          y: cap.centerY,
          direction: proj.direction,
          radius: proj.hitRadius,
          age: 0,
          lifetime: 0.25,
        });
      }

      if (proj.type === 'fire_phoenix') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'fire_explosion', 0.65, target.id);
      } else if (proj.type === 'bazooka_rocket') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'bazooka_explosion', 0.75, target.id);
      } else if (proj.type === 'gravity_cannon') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'gravity_explosion', 0.85, target.id);
      } else if (proj.type === 'mage_bolt') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'mage_bolt_splash', 0.7, target.id);
      }

      if (proj.pierceLeft <= 0) break;
    }
  }
}

export function stepSkyDrop(ctx: InstantSkillContext, proj: ActiveProjectile): void {
  if (proj.y < proj.targetY || proj.hitTargetIds.size > 0) return;

  ctx.pushEffect({
    id: ctx.allocId(),
    type: 'ice_rain_impact',
    x: proj.x,
    y: proj.targetY,
    direction: proj.direction,
    radius: proj.hitRadius,
    age: 0,
    lifetime: 0.55,
  });
  for (const target of ctx.targets) {
    if (!target.alive) continue;
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, proj.targetY));
    if (Math.hypot(target.x - proj.x, clampedY - proj.targetY) <= proj.hitRadius + target.radius) {
      proj.hitTargetIds.add(target.id);
      emitTargetProjectileHit({
        bus: ctx.bus,
        target,
        centerY: cap.centerY,
        attackerId: proj.attackerId,
        baseDamage: proj.damage,
        damageType: proj.damageType,
        projectileType: proj.type,
        critChancePercent: proj.critChancePercent,
        critDamagePercent: proj.critDamagePercent,
        direction: proj.direction,
        allocId: ctx.allocId,
        pushEffect: ctx.pushEffect,
      });
    }
  }
  proj.pierceLeft = 0;
}
