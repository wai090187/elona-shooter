import type { EventBus } from '../../shared/event_bus';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import { emitTargetProjectileHit, getTargetCapsule } from './combat_geometry';
import type { ActiveEffect, ProjectileStatEntry, SpawnProjectilePayload } from './combat_types';

export { detonateArea, resolveAoeBurstHit } from './combat_aoe_skills';
export { resolveChainHit } from './combat_chain_skill';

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
    if (dist <= stat.hitRadius + target.radius) candidates.push({ target, cap, dist });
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
      radius: stat.hitRadius,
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
