import type { DamageType } from '../../shared/types';
import { clampGroundY, emitTargetProjectileHit, getTargetCapsule, isAirborneTarget } from './combat_geometry';
import type { InstantSkillContext } from './combat_instant_skills';
import type { ActiveProjectile, ProjectileStatEntry, SpawnProjectilePayload } from './combat_types';

export function resolveAoeBurstHit(
  ctx: InstantSkillContext,
  payload: SpawnProjectilePayload,
  stat: ProjectileStatEntry,
  damageType: DamageType,
  critChancePercent: number,
  critDamagePercent: number
): void {
  const radius = Math.max(16, stat.hitRadius);
  const isFreeze = payload.projectileType === 'mage_frozen';
  const freezeDuration = isFreeze ? Math.max(0.5, payload.freezeDuration ?? 2.0) : 0;
  const targetY = isFreeze ? clampGroundY(payload.aimY) : payload.aimY;

  ctx.pushEffect({
    id: ctx.allocId(),
    type: isFreeze ? 'mage_frozen_impact' : 'mage_lightning_strike_impact',
    x: payload.aimX,
    y: targetY,
    direction: payload.direction,
    radius,
    age: 0,
    lifetime: isFreeze ? 0.95 : 0.85,
  });

  const baseDamage = payload.damage || stat.damage;
  for (const target of ctx.targets) {
    if (!target.alive || (isFreeze && isAirborneTarget(target))) continue;
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, targetY));
    if (Math.hypot(target.x - payload.aimX, clampedY - targetY) <= radius + target.radius) {
      emitTargetProjectileHit({
        bus: ctx.bus,
        target,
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
        freezeDuration,
      });
    }
  }
}

export function detonateArea(
  ctx: InstantSkillContext,
  proj: ActiveProjectile,
  centerX: number,
  centerY: number,
  effectType: 'fire_explosion' | 'bazooka_explosion' | 'grenade_explosion' | 'gravity_explosion' | 'mage_bolt_splash',
  splashMultiplier: number,
  skipTargetId?: number
): void {
  ctx.pushEffect({
    id: ctx.allocId(),
    type: effectType,
    x: centerX,
    y: centerY,
    direction: proj.direction,
    radius: proj.splashRadius,
    age: 0,
    lifetime: effectType === 'gravity_explosion' ? 1.05 : effectType === 'mage_bolt_splash' ? 0.34 : 0.58,
  });
  if (effectType !== 'mage_bolt_splash') {
    ctx.bus.emit('combat:explosion', {
      kind: effectType === 'bazooka_explosion' || effectType === 'gravity_explosion' ? 'bazooka' : effectType === 'grenade_explosion' ? 'grenade' : 'fire',
      x: centerX,
      y: centerY,
    });
  }
  for (const splashTarget of ctx.targets) {
    if (!splashTarget.alive || splashTarget.id === skipTargetId) continue;
    const splashCap = getTargetCapsule(splashTarget);
    const clampedY = Math.max(splashCap.topY, Math.min(splashCap.bottomY, centerY));
    if (Math.hypot(splashTarget.x - centerX, clampedY - centerY) <= proj.splashRadius) {
      emitTargetProjectileHit({
        bus: ctx.bus,
        target: splashTarget,
        centerY: splashCap.centerY,
        attackerId: proj.attackerId,
        baseDamage: Math.max(1, Math.round(proj.damage * splashMultiplier)),
        damageType: proj.damageType,
        projectileType: proj.type,
        critChancePercent: proj.critChancePercent,
        critDamagePercent: proj.critDamagePercent,
        direction: proj.direction,
        allocId: ctx.allocId,
      });
    }
  }
}
