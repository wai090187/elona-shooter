import {
  emitTargetProjectileHit,
  getTargetCapsule,
  isAirborneTarget,
  segmentToVerticalSegmentDistance,
} from './combat_geometry';
import { detonateArea, type InstantSkillContext } from './combat_instant_skills';
import {
  stepBeam,
  stepGroundZone,
  stepLightningStrikeWaves,
} from './combat_zone_updater';
import type { ActiveProjectile } from './combat_types';

function stepLinearOrFlame(
  ctx: InstantSkillContext,
  proj: ActiveProjectile,
  prevX: number,
  prevY: number
): void {
  const dynamicHitRadius =
    proj.kind === 'flame'
      ? proj.hitRadius * (0.65 + (proj.age / proj.lifetime) * 0.85)
      : proj.hitRadius;

  for (const target of ctx.targets) {
    if (!target.alive || proj.hitTargetIds.has(target.id)) continue;
    if (
      proj.type === 'pala_earth_wave' &&
      (isAirborneTarget(target) || Math.abs(target.y - proj.groundY) > 54)
    ) {
      continue;
    }
    const cap = getTargetCapsule(target);
    const dist = segmentToVerticalSegmentDistance(
      target.x,
      cap.topY,
      cap.bottomY,
      prevX,
      prevY,
      proj.x,
      proj.y
    );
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
          age: 0,
          lifetime: 0.25,
        });
      }

      if (proj.type === 'fire_phoenix') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'fire_explosion', 0.65, target.id);
      } else if (proj.type === 'bazooka_rocket') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'bazooka_explosion', 0.75, target.id);
      } else if (proj.type === 'mage_bolt') {
        detonateArea(ctx, proj, target.x, cap.centerY, 'mage_bolt_splash', 0.7, target.id);
      }

      if (proj.pierceLeft <= 0) break;
    }
  }
}

function stepSkyDrop(ctx: InstantSkillContext, proj: ActiveProjectile): void {
  if (proj.y < proj.targetY || proj.hitTargetIds.size > 0) return;

  ctx.pushEffect({
    id: ctx.allocId(),
    type: 'ice_rain_impact',
    x: proj.x,
    y: proj.targetY,
    direction: proj.direction,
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

export function stepHeroProjectiles(
  ctx: InstantSkillContext,
  projectiles: readonly ActiveProjectile[],
  stageWidth: number,
  dt: number
): ActiveProjectile[] {
  const surviving: ActiveProjectile[] = [];

  for (const proj of projectiles) {
    const prevX = proj.x;
    const prevY = proj.y;
    proj.age += dt;

    if (proj.kind === 'grenade') {
      if (!proj.landed) {
        const t = Math.min(1, proj.age / proj.flightDuration);
        proj.x = proj.startX + (proj.targetX - proj.startX) * t;
        const linY = proj.startY + (proj.targetY - proj.startY) * t;
        proj.y = linY - 4 * 62 * t * (1 - t);
        if (t >= 1) {
          proj.landed = true;
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        }
      } else {
        proj.fuseTimer -= dt;
        if (proj.fuseTimer <= 0) {
          detonateArea(ctx, proj, proj.x, proj.y, 'grenade_explosion', 1.0);
          proj.pierceLeft = 0;
        }
      }
      if (proj.pierceLeft > 0) surviving.push(proj);
      continue;
    }

    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (proj.kind === 'linear' || proj.kind === 'flame') {
      stepLinearOrFlame(ctx, proj, prevX, prevY);
    } else if (proj.kind === 'sky_drop') {
      stepSkyDrop(ctx, proj);
    } else if (proj.kind === 'beam') {
      stepBeam(ctx, proj);
    } else if (proj.kind === 'aoe_burst' && proj.type === 'mage_lightning_strike') {
      stepLightningStrikeWaves(ctx, proj, stageWidth);
    } else if (proj.kind === 'ground_zone') {
      stepGroundZone(ctx, proj);
    }

    const outOfBounds =
      proj.x < -180 || proj.x > stageWidth + 180 || proj.y < -360 || proj.y > 760;
    const exceededRange =
      proj.maxRange > 0 &&
      proj.kind !== 'beam' &&
      proj.kind !== 'ground_zone' &&
      proj.kind !== 'aoe_burst' &&
      Math.hypot(proj.x - proj.startX, proj.y - proj.startY) >= proj.maxRange;
    if (
      proj.age < proj.lifetime &&
      !exceededRange &&
      !outOfBounds &&
      (proj.kind === 'beam' ||
        proj.kind === 'ground_zone' ||
        proj.kind === 'aoe_burst' ||
        proj.pierceLeft > 0)
    ) {
      surviving.push(proj);
    }
  }

  return surviving;
}
