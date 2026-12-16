import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType } from '../../shared/types';
import { clampGroundY } from './combat_geometry';
import {
  resolveAoeBurstHit,
  resolveChainHit,
  resolveCrosshairHit,
  type InstantSkillContext,
} from './combat_instant_skills';
import { createMuzzleEffect } from './combat_melee_fx';
import type {
  ActiveProjectile,
  ProjectileStatEntry,
  SpawnProjectilePayload,
} from './combat_types';

function clampToRange(
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  maxRange: number
): { x: number; y: number } {
  if (maxRange <= 0) return { x: tx, y: ty };
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxRange || dist <= 1e-6) return { x: tx, y: ty };
  const ratio = maxRange / dist;
  return { x: ox + dx * ratio, y: oy + dy * ratio };
}

export function spawnHeroProjectile(params: {
  payload: SpawnProjectilePayload;
  stageWidth: number;
  ctx: InstantSkillContext;
  pushProjectile: (proj: ActiveProjectile) => void;
  onProjectileFired: () => void;
}): void {
  const { payload, stageWidth, ctx, pushProjectile, onProjectileFired } = params;
  const stat = (runtimeConfig.projectiles as Record<string, ProjectileStatEntry>)[
    payload.projectileType
  ];
  if (!stat) return;

  const damageType: DamageType = payload.damageType ?? stat.damageType ?? 'slash';
  const critChancePercent = Math.max(0, Math.min(100, payload.critChancePercent ?? 0));
  const critDamagePercent = Math.max(100, payload.critDamagePercent ?? 150);
  const slowPercent = payload.slowPercent ?? stat.slowPercent ?? 0;
  const slowDuration = payload.slowDuration ?? stat.slowDuration ?? 0;
  const configuredRange = Math.max(0, payload.maxRange ?? stat.maxRange ?? 0);

  onProjectileFired();

  const muzzle = createMuzzleEffect(
    ctx.allocId(),
    payload.projectileType,
    payload.x,
    payload.y,
    payload.direction
  );
  if (muzzle) ctx.pushEffect(muzzle);

  const baseProj: Omit<
    ActiveProjectile,
    'id' | 'x' | 'y' | 'startX' | 'startY' | 'vx' | 'vy' | 'angle' | 'lifetime' | 'maxRange' | 'kind'
  > = {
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

  if (stat.kind === 'sky_drop') {
    const drop = clampToRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(),
      x: drop.x + 75,
      y: drop.y - 270,
      startX: drop.x + 75,
      startY: drop.y - 270,
      vx: -120,
      vy: stat.speed,
      angle: Math.PI,
      lifetime: stat.lifetime,
      maxRange: 0,
      kind: 'sky_drop',
      targetX: drop.x,
      targetY: drop.y,
    });
    return;
  }

  if (stat.kind === 'beam') {
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(),
      x: payload.x,
      y: payload.y,
      startX: payload.x,
      startY: payload.y,
      vx: 0,
      vy: 0,
      angle: payload.angle,
      splashRadius: 0,
      knockbackX: 0,
      dotDps: 0,
      dotDuration: 0,
      lifetime: stat.lifetime,
      maxRange: configuredRange > 0 ? configuredRange : 1550,
      kind: 'beam',
    });
    if (payload.projectileType === 'light_beam') {
      ctx.pushEffect({
        id: ctx.allocId(),
        type: 'light_rain',
        x: payload.aimX,
        y: payload.aimY - 46,
        direction: payload.direction,
        age: 0,
        lifetime: 0.72,
      });
      ctx.pushEffect({
        id: ctx.allocId(),
        type: 'light_impact',
        x: payload.aimX,
        y: payload.aimY,
        direction: payload.direction,
        age: 0,
        lifetime: 0.85,
      });
    }
    return;
  }

  if (stat.kind === 'chain') {
    resolveChainHit(ctx, payload, stat, damageType, critChancePercent, critDamagePercent);
    return;
  }

  if (stat.kind === 'aoe_burst') {
    if (payload.projectileType === 'mage_lightning_strike') {
      const groundY = clampGroundY(payload.aimY);
      pushProjectile({
        ...baseProj,
        id: ctx.allocId(),
        x: payload.aimX,
        y: groundY,
        startX: payload.x,
        startY: payload.y,
        vx: 0,
        vy: 0,
        angle: payload.angle,
        splashRadius: 0,
        knockbackX: 0,
        dotDps: 0,
        dotDuration: 0,
        slowPercent: 0,
        slowDuration: 0,
        lifetime: Math.max(1.25, stat.lifetime || 1.25),
        maxRange: 0,
        kind: 'aoe_burst',
        targetY: groundY,
        landed: true,
      });
      return;
    }
    resolveAoeBurstHit(ctx, payload, stat, damageType, critChancePercent, critDamagePercent);
    return;
  }

  if (stat.kind === 'ground_zone') {
    const groundAimY = clampGroundY(payload.aimY);
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(),
      x: payload.aimX,
      y: groundAimY,
      startX: payload.x,
      startY: payload.y,
      vx: 0,
      vy: 0,
      angle: payload.angle,
      splashRadius: 0,
      knockbackX: 0,
      dotDps: payload.dotDps ?? stat.dotDps ?? 16,
      dotDuration: payload.dotDuration ?? stat.dotDuration ?? 4.5,
      slowPercent: 0,
      slowDuration: 0,
      lifetime: payload.dotDuration ?? stat.lifetime,
      maxRange: 0,
      kind: 'ground_zone',
      targetY: groundAimY,
      landed: true,
    });
    return;
  }

  if (stat.kind === 'grenade') {
    const target = clampToRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
    const dist = Math.hypot(target.x - payload.x, target.y - payload.y);
    const flightDuration = Math.max(0.28, Math.min(0.58, dist / Math.max(240, stat.speed)));
    const fuseSeconds = payload.fuseSeconds ?? stat.fuseSeconds ?? 1.0;
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(),
      x: payload.x,
      y: payload.y,
      startX: payload.x,
      startY: payload.y,
      vx: 0,
      vy: 0,
      angle: payload.angle,
      splashRadius: stat.splashRadius ?? 96,
      knockbackX: 0,
      dotDps: 0,
      dotDuration: 0,
      lifetime: flightDuration + fuseSeconds + 0.4,
      maxRange: 0,
      kind: 'grenade',
      targetX: target.x,
      targetY: target.y,
      flightDuration,
      fuseTimer: fuseSeconds,
    });
    return;
  }

  if (stat.kind === 'crosshair') {
    if (payload.useLinearBullet) {
      const bulletRange =
        configuredRange > 0 ? configuredRange : Math.round(stageWidth * (2 / 3));
      pushProjectile({
        ...baseProj,
        id: ctx.allocId(),
        x: payload.x,
        y: payload.y,
        startX: payload.x,
        startY: payload.y,
        vx: Math.cos(payload.angle) * stat.speed,
        vy: Math.sin(payload.angle) * stat.speed,
        angle: payload.angle,
        lifetime: bulletRange / Math.max(1, stat.speed),
        maxRange: bulletRange,
        kind: 'linear',
      });
      return;
    }
    resolveCrosshairHit(
      ctx,
      payload,
      stat,
      damageType,
      critChancePercent,
      critDamagePercent,
      slowPercent,
      slowDuration
    );
    return;
  }

  const effectiveLifetime =
    configuredRange > 0 && stat.speed > 0 ? configuredRange / stat.speed : stat.lifetime;

  pushProjectile({
    ...baseProj,
    id: ctx.allocId(),
    x: payload.x,
    y: payload.y,
    startX: payload.x,
    startY: payload.y,
    vx: Math.cos(payload.angle) * stat.speed,
    vy: Math.sin(payload.angle) * stat.speed,
    angle: payload.angle,
    pierceLeft: payload.projectileType === 'wind_volley' ? 1 : stat.pierce,
    lifetime: effectiveLifetime,
    maxRange: configuredRange,
    kind: stat.kind,
  });
}
