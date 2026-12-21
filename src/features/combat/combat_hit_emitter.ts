import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import type { DamageType, FacingDirection, ProjectileKind, TargetSnapshot } from '../../shared/types';
import type { ActiveEffect, ActiveProjectile } from './combat_types';

export function rollCritDamage(
  baseDamage: number,
  proj: Pick<ActiveProjectile, 'critChancePercent' | 'critDamagePercent'>
): { finalDamage: number; isCrit: boolean } {
  const isCrit = proj.critChancePercent > 0 && Math.random() * 100 < proj.critChancePercent;
  const finalDamage = isCrit ? Math.max(1, Math.round((baseDamage * proj.critDamagePercent) / 100)) : baseDamage;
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
    bus, target, centerY, attackerId, baseDamage, damageType, projectileType,
    critChancePercent, critDamagePercent, direction, allocId, pushEffect,
    knockbackX, dotDps, dotDuration, slowPercent, slowDuration, freezeDuration,
  } = params;
  if (rollDodge(target.dodgeChancePercent, damageType)) {
    bus.emit('combat:dodged', { x: target.x, y: centerY - 24, isHero: false, targetId: target.id });
    return;
  }
  const { finalDamage, isCrit } = rollCritDamage(baseDamage, { critChancePercent, critDamagePercent });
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
    pushEffect({ id: allocId(), type: 'weak_spot_crit', x: target.x, y: centerY, direction, age: 0, lifetime: 0.36 });
  }
}
