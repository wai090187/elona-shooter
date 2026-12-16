import type { EventBus } from '../../shared/event_bus';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import {
  clampGroundY,
  emitTargetProjectileHit,
  getTargetCapsule,
  isAirborneTarget,
} from './combat_geometry';
import type {
  ActiveEffect,
  ActiveProjectile,
  ProjectileStatEntry,
  SpawnProjectilePayload,
} from './combat_types';

export interface InstantSkillContext {
  bus: EventBus;
  targets: readonly TargetSnapshot[];
  allocId: () => number;
  pushEffect: (effect: ActiveEffect) => void;
}

export function resolveCrosshairHit(
  ctx: InstantSkillContext,
  payload: SpawnProjectilePayload,
  stat: ProjectileStatEntry,
  damageType: DamageType,
  critChancePercent: number,
  critDamagePercent: number,
  slowPercent: number,
  slowDuration: number
): void {
  const candidates: Array<{
    target: TargetSnapshot;
    cap: ReturnType<typeof getTargetCapsule>;
    dist: number;
  }> = [];
  for (const target of ctx.targets) {
    if (!target.alive) continue;
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, payload.aimY));
    const dist = Math.hypot(target.x - payload.aimX, clampedY - payload.aimY);
    if (dist <= stat.hitRadius + target.radius) {
      candidates.push({ target, cap, dist });
    }
  }
  if (candidates.length === 0) return;

  candidates.sort((a, b) => a.dist - b.dist);
  let pierceLeft = Math.max(1, stat.pierce);
  const baseDamage = payload.damage || stat.damage;
  for (const { target, cap } of candidates) {
    if (pierceLeft <= 0) break;
    pierceLeft--;
    ctx.pushEffect({
      id: ctx.allocId(),
      type: 'bullet_crosshair_impact',
      x: payload.aimX,
      y: payload.aimY,
      direction: payload.direction,
      age: 0,
      lifetime: 0.2,
    });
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
      slowPercent,
      slowDuration,
    });
  }
}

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
  const bounceRange = Math.max(140, stat.hitRadius);
  const chainPoints: Array<{ x: number; y: number }> = [{ x: payload.x, y: payload.y }];

  if (aliveTargets.length === 0) {
    chainPoints.push({ x: payload.aimX, y: payload.aimY });
    ctx.pushEffect({
      id: ctx.allocId(),
      type: 'mage_lightning_chain',
      x: payload.x,
      y: payload.y,
      direction: payload.direction,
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

    const curCap = cap;
    let nextTarget: TargetSnapshot | null = null;
    let bestNextDist = bounceRange;
    for (const candidate of aliveTargets) {
      if (hitIds.has(candidate.id)) continue;
      const candCap = getTargetCapsule(candidate);
      const dist = Math.hypot(candidate.x - currentTarget.x, candCap.centerY - curCap.centerY);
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
    chainPoints,
    age: 0,
    lifetime: stat.lifetime || 0.65,
  });
}

export function resolveAoeBurstHit(
  ctx: InstantSkillContext,
  payload: SpawnProjectilePayload,
  stat: ProjectileStatEntry,
  damageType: DamageType,
  critChancePercent: number,
  critDamagePercent: number
): void {
  const radius = Math.max(40, stat.hitRadius);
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
    if (!target.alive) continue;
    if (isFreeze && isAirborneTarget(target)) continue;
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, targetY));
    const dist = Math.hypot(target.x - payload.aimX, clampedY - targetY);
    if (dist <= radius + target.radius) {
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
  effectType: 'fire_explosion' | 'bazooka_explosion' | 'grenade_explosion' | 'mage_bolt_splash',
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
    lifetime: effectType === 'mage_bolt_splash' ? 0.34 : 0.58,
  });
  if (effectType !== 'mage_bolt_splash') {
    ctx.bus.emit('combat:explosion', {
      kind:
        effectType === 'bazooka_explosion'
          ? 'bazooka'
          : effectType === 'grenade_explosion'
          ? 'grenade'
          : 'fire',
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
