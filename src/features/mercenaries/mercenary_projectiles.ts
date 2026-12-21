import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import type { MercEffect, MercProjectile } from './mercenary_combat';

export function emitMercHit(
  bus: EventBus,
  unit: { id: string; damage: number; damageType: DamageType; critChancePercent: number; critDamagePercent: number },
  target: TargetSnapshot,
  projKind: 'sword_slash' | 'arrow' | 'mage_bolt',
  extra?: { stunDuration?: number; slowPercent?: number; slowDuration?: number }
): void {
  if (rollDodge(target.dodgeChancePercent, unit.damageType)) {
    bus.emit('combat:dodged', { x: target.x, y: target.y - target.hoverHeight - 36, isHero: false, targetId: target.id });
    return;
  }
  const isCrit = unit.critChancePercent > 0 && Math.random() * 100 < unit.critChancePercent;
  const rolled = isCrit ? Math.max(1, Math.round((unit.damage * unit.critDamagePercent) / 100)) : unit.damage;
  const finalDamage = computeArmorDamage(rolled, unit.damageType, target.armorType);
  bus.emit('combat:projectile_hit', {
    targetId: target.id, attackerId: unit.id, damage: finalDamage, damageType: unit.damageType,
    damageMultiplier: getArmorDamageMultiplier(unit.damageType, target.armorType),
    projectileType: projKind, x: target.x, y: target.y - target.hoverHeight - 24,
    isCrit, isWeakSpot: isCrit, stunDuration: extra?.stunDuration, slowPercent: extra?.slowPercent, slowDuration: extra?.slowDuration,
  });
}

export function stepMercProjectiles(
  bus: EventBus,
  projectiles: MercProjectile[],
  targets: readonly TargetSnapshot[],
  dt: number,
  allocId: () => number,
  pushEffect: (e: MercEffect) => void
): MercProjectile[] {
  const next: MercProjectile[] = [];
  for (const p of projectiles) {
    p.age += dt;
    if (p.age >= p.lifetime) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const hitTarget = targets.find((t) => t.alive && Math.hypot(t.x - p.x, t.y - t.hoverHeight - 24 - p.y) <= t.radius + p.hitRadius);
    if (!hitTarget) { next.push(p); continue; }

    const unitRef = { id: p.attackerId, damage: p.damage, damageType: p.damageType, critChancePercent: p.critChancePercent, critDamagePercent: p.critDamagePercent };
    if (p.kind === 'arrow') {
      emitMercHit(bus, unitRef, hitTarget, 'arrow');
      continue;
    }

    pushEffect({ id: allocId(), kind: 'dark_splash', x: p.x, y: p.y, radius: p.splashRadius, age: 0, lifetime: 0.34 });
    for (const t of targets) {
      if (!t.alive) continue;
      if (Math.hypot(t.x - p.x, t.y - t.hoverHeight - 24 - p.y) <= p.splashRadius + t.radius) {
        emitMercHit(bus, unitRef, t, 'mage_bolt', { slowPercent: p.slowPercent, slowDuration: p.slowDuration });
      }
    }
  }
  return next;
}
