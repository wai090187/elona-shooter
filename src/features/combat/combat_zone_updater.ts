import {
  clampGroundY,
  emitTargetProjectileHit,
  getTargetCapsule,
  isAirborneTarget,
  segmentToVerticalSegmentDistance,
} from './combat_geometry';
import type { InstantSkillContext } from './combat_instant_skills';
import type { ActiveProjectile } from './combat_types';

export function stepBeam(ctx: InstantSkillContext, proj: ActiveProjectile): void {
  const expectedTicks = Math.floor(proj.age / 0.22) + 1;
  if (expectedTicks <= proj.beamTicks) return;

  proj.beamTicks = expectedTicks;
  const beamLength = proj.maxRange > 0 ? proj.maxRange : 1550;
  const beamEndX = proj.x + Math.cos(proj.angle) * beamLength;
  const beamEndY = proj.y + Math.sin(proj.angle) * beamLength;
  const baseTick = Math.round(proj.damage / 3);
  for (const target of ctx.targets) {
    if (!target.alive) continue;
    const cap = getTargetCapsule(target);
    const dist = segmentToVerticalSegmentDistance(
      target.x,
      cap.topY,
      cap.bottomY,
      proj.x,
      proj.y,
      beamEndX,
      beamEndY
    );
    if (dist <= proj.hitRadius + target.radius) {
      emitTargetProjectileHit({
        bus: ctx.bus,
        target,
        centerY: cap.centerY,
        attackerId: proj.attackerId,
        baseDamage: baseTick,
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

export function stepLightningStrikeWaves(
  ctx: InstantSkillContext,
  proj: ActiveProjectile,
  stageWidth: number
): void {
  const waveInterval = Math.min(0.24, Math.max(0.12, (proj.lifetime - 0.15) / 4));
  const expectedWaves = Math.min(5, Math.floor(proj.age / waveInterval) + 1);
  const radius = Math.max(16, proj.hitRadius);
  const spreadScale = radius / 150;
  const waveOffsets = [0, -75, 75, -40, 40].map((v) => Math.round(v * spreadScale));
  while (proj.beamTicks < expectedWaves) {
    const waveIdx = proj.beamTicks;
    const offset = waveOffsets[waveIdx] ?? 0;
    proj.beamTicks++;
    const waveX = Math.max(60, Math.min(stageWidth - 60, proj.targetX + offset));
    const waveY = clampGroundY(proj.targetY);
    ctx.pushEffect({
      id: ctx.allocId(),
      type: 'mage_lightning_strike_impact',
      x: waveX,
      y: waveY,
      direction: proj.direction,
      radius,
      age: 0,
      lifetime: 0.72,
    });
    const baseWave = Math.floor(proj.damage / 5);
    const remainder = proj.damage % 5;
    const waveDamage = Math.max(1, baseWave + (waveIdx < remainder ? 1 : 0));
    for (const target of ctx.targets) {
      if (!target.alive) continue;
      if (Math.abs(target.x - waveX) <= radius + target.radius) {
        const cap = getTargetCapsule(target);
        emitTargetProjectileHit({
          bus: ctx.bus,
          target,
          centerY: cap.centerY,
          attackerId: proj.attackerId,
          baseDamage: waveDamage,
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
  }
}

export function stepGroundZone(ctx: InstantSkillContext, proj: ActiveProjectile): void {
  const tickInterval = 0.5;
  const expectedTicks = Math.floor(proj.age / tickInterval) + 1;
  if (expectedTicks <= proj.beamTicks) return;

  proj.beamTicks = expectedTicks;
  const isInitial = expectedTicks === 1;
  const tickDamage = isInitial
    ? proj.damage
    : Math.max(1, Math.round(proj.dotDps * tickInterval));
  for (const target of ctx.targets) {
    if (!target.alive || isAirborneTarget(target)) continue;
    const cap = getTargetCapsule(target);
    const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, proj.targetY));
    const dist = Math.hypot(target.x - proj.targetX, clampedY - proj.targetY);
    if (dist <= proj.hitRadius + target.radius) {
      emitTargetProjectileHit({
        bus: ctx.bus,
        target,
        centerY: cap.centerY,
        attackerId: proj.attackerId,
        baseDamage: tickDamage,
        damageType: proj.damageType,
        projectileType: proj.type,
        critChancePercent: proj.critChancePercent,
        critDamagePercent: proj.critDamagePercent,
        direction: proj.direction,
        allocId: ctx.allocId,
        dotDps: proj.dotDps,
        dotDuration: proj.dotDps > 0 ? 1.0 : undefined,
      });
    }
  }
}
