import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType } from '../../shared/types';
import { resolveCrosshairHit, type InstantSkillContext } from './combat_instant_skills';
import { createMuzzleEffect } from './combat_melee_fx';
import { clampProjectileRange, trySpawnSpecialProjectileKind, type ProjectileBaseFields } from './combat_skill_spawner';
import type { ActiveProjectile, ProjectileStatEntry, SpawnProjectilePayload } from './combat_types';

export function spawnHeroProjectile(params: {
  payload: SpawnProjectilePayload;
  stageWidth: number;
  ctx: InstantSkillContext;
  pushProjectile: (proj: ActiveProjectile) => void;
  onProjectileFired: () => void;
}): void {
  const { payload, stageWidth, ctx, pushProjectile, onProjectileFired } = params;
  const stat = (runtimeConfig.projectiles as Record<string, ProjectileStatEntry>)[payload.projectileType];
  if (!stat) return;

  const damageType: DamageType = payload.damageType ?? stat.damageType ?? 'slash';
  const critChancePercent = Math.max(0, Math.min(100, payload.critChancePercent ?? 0));
  const critDamagePercent = Math.max(100, payload.critDamagePercent ?? 150);
  const slowPercent = payload.slowPercent ?? stat.slowPercent ?? 0;
  const slowDuration = payload.slowDuration ?? stat.slowDuration ?? 0;
  const configuredRange = Math.max(0, payload.maxRange ?? stat.maxRange ?? 0);

  onProjectileFired();
  const muzzle = createMuzzleEffect(ctx.allocId(), payload.projectileType, payload.x, payload.y, payload.direction);
  if (muzzle) ctx.pushEffect(muzzle);

  const baseProj: ProjectileBaseFields = {
    attackerId: payload.attackerId,
    type: payload.projectileType,
    damageType,
    direction: payload.direction,
    damage: payload.damage || stat.damage,
    critChancePercent,
    critDamagePercent,
    pierceLeft: stat.pierce,
    hitRadius: stat.hitRadius,
    splashRadius: stat.splashRadius ?? 0,
    knockbackX: payload.knockbackX ?? stat.knockbackX ?? 0,
    dotDps: payload.dotDps ?? stat.dotDps ?? 0,
    dotDuration: payload.dotDuration ?? stat.dotDuration ?? 0,
    slowPercent,
    slowDuration,
    age: 0,
    groundY: payload.groundY,
    targetX: payload.aimX,
    targetY: payload.aimY,
    flightDuration: 0,
    fuseTimer: 0,
    landed: false,
    hitTargetIds: new Set(),
    beamTicks: 0,
  };

  if (
    trySpawnSpecialProjectileKind({
      stat, payload, baseProj, ctx, configuredRange, damageType, critChancePercent, critDamagePercent, pushProjectile,
    })
  ) {
    return;
  }

  if (stat.kind === 'sky_drop') {
    const drop = clampProjectileRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(), x: drop.x + 75, y: drop.y - 270, startX: drop.x + 75, startY: drop.y - 270,
      vx: -120, vy: stat.speed, angle: Math.PI, lifetime: stat.lifetime, maxRange: 0,
      kind: 'sky_drop', targetX: drop.x, targetY: drop.y,
    });
    return;
  }

  if (stat.kind === 'beam') {
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(), x: payload.x, y: payload.y, startX: payload.x, startY: payload.y,
      vx: 0, vy: 0, angle: payload.angle, splashRadius: 0, knockbackX: 0, dotDps: 0, dotDuration: 0,
      lifetime: stat.lifetime, maxRange: configuredRange > 0 ? configuredRange : 1550, kind: 'beam',
    });
    if (payload.projectileType === 'light_beam') {
      ctx.pushEffect({ id: ctx.allocId(), type: 'light_rain', x: payload.aimX, y: payload.aimY - 46, direction: payload.direction, radius: stat.hitRadius, age: 0, lifetime: 0.72 });
      ctx.pushEffect({ id: ctx.allocId(), type: 'light_impact', x: payload.aimX, y: payload.aimY, direction: payload.direction, radius: stat.hitRadius, age: 0, lifetime: 0.85 });
    }
    return;
  }

  if (stat.kind === 'crosshair') {
    if (payload.useLinearBullet) {
      const bulletRange = configuredRange > 0 ? configuredRange : Math.round(stageWidth * (2 / 3));
      pushProjectile({
        ...baseProj,
        id: ctx.allocId(), x: payload.x, y: payload.y, startX: payload.x, startY: payload.y,
        vx: Math.cos(payload.angle) * stat.speed, vy: Math.sin(payload.angle) * stat.speed,
        angle: payload.angle, lifetime: bulletRange / Math.max(1, stat.speed), maxRange: bulletRange, kind: 'linear',
      });
      return;
    }
    resolveCrosshairHit(ctx, payload, stat, damageType, critChancePercent, critDamagePercent, slowPercent, slowDuration);
    return;
  }

  const effectiveLifetime = configuredRange > 0 && stat.speed > 0 ? configuredRange / stat.speed : stat.lifetime;
  pushProjectile({
    ...baseProj,
    id: ctx.allocId(), x: payload.x, y: payload.y, startX: payload.x, startY: payload.y,
    vx: Math.cos(payload.angle) * stat.speed, vy: Math.sin(payload.angle) * stat.speed,
    angle: payload.angle, pierceLeft: payload.projectileType === 'wind_volley' ? 1 : stat.pierce,
    lifetime: effectiveLifetime, maxRange: configuredRange, kind: stat.kind,
  });
}
