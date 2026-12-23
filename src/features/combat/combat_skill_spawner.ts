import type { DamageType } from '../../shared/types';
import { clampGroundY } from './combat_geometry';
import { resolveAoeBurstHit, resolveChainHit, type InstantSkillContext } from './combat_instant_skills';
import type { ActiveProjectile, ProjectileStatEntry, SpawnProjectilePayload } from './combat_types';

export type ProjectileBaseFields = Omit<
  ActiveProjectile,
  'id' | 'x' | 'y' | 'startX' | 'startY' | 'vx' | 'vy' | 'angle' | 'lifetime' | 'maxRange' | 'kind'
>;

export function clampProjectileRange(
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

export function trySpawnSpecialProjectileKind(params: {
  stat: ProjectileStatEntry;
  payload: SpawnProjectilePayload;
  baseProj: ProjectileBaseFields;
  ctx: InstantSkillContext;
  configuredRange: number;
  damageType: DamageType;
  critChancePercent: number;
  critDamagePercent: number;
  pushProjectile: (proj: ActiveProjectile) => void;
}): boolean {
  const {
    stat, payload, baseProj, ctx, configuredRange,
    damageType, critChancePercent, critDamagePercent, pushProjectile,
  } = params;

  if (stat.kind === 'chain') {
    resolveChainHit(ctx, payload, stat, damageType, critChancePercent, critDamagePercent);
    return true;
  }

  if (stat.kind === 'aoe_burst') {
    const clampedAim = clampProjectileRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
    if (payload.projectileType === 'mage_lightning_strike') {
      const groundY = clampGroundY(clampedAim.y);
      pushProjectile({
        ...baseProj,
        id: ctx.allocId(),
        x: clampedAim.x,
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
        maxRange: configuredRange,
        kind: 'aoe_burst',
        targetX: clampedAim.x,
        targetY: groundY,
        landed: true,
      });
      return true;
    }
    resolveAoeBurstHit(
      ctx,
      { ...payload, aimX: clampedAim.x, aimY: clampedAim.y },
      stat,
      damageType,
      critChancePercent,
      critDamagePercent
    );
    return true;
  }

  if (stat.kind === 'ground_zone') {
    const clampedAim = clampProjectileRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
    const groundAimY = clampGroundY(clampedAim.y);
    pushProjectile({
      ...baseProj,
      id: ctx.allocId(),
      x: clampedAim.x,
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
      maxRange: configuredRange,
      kind: 'ground_zone',
      targetX: clampedAim.x,
      targetY: groundAimY,
      landed: true,
    });
    return true;
  }

  if (stat.kind === 'grenade') {
    const target = clampProjectileRange(payload.x, payload.y, payload.aimX, payload.aimY, configuredRange);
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
    return true;
  }

  return false;
}
