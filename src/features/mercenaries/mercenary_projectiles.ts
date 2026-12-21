import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import type { MercEffect, MercProjectile } from './mercenary_combat';
import { spawnMudZone, type MercMudZone } from './mercenary_mud_zone';

export function emitMercHit(
  bus: EventBus,
  unit: { id: string; damage: number; damageType: DamageType; critChancePercent: number; critDamagePercent: number },
  target: TargetSnapshot,
  projKind: 'sword_slash' | 'arrow' | 'mage_bolt',
  extra?: { stunDuration?: number; slowPercent?: number; slowDuration?: number }
): void {
  if (unit.damage <= 0) {
    bus.emit('combat:projectile_hit', {
      targetId: target.id, attackerId: unit.id, damage: 0, damageType: unit.damageType,
      damageMultiplier: 0, projectileType: projKind, x: target.x, y: target.y - target.hoverHeight - 24,
      isCrit: false, isWeakSpot: false, stunDuration: extra?.stunDuration, slowPercent: extra?.slowPercent, slowDuration: extra?.slowDuration,
    });
    return;
  }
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
  pushEffect: (e: MercEffect) => void,
  pushMudZone?: (z: MercMudZone) => void
): MercProjectile[] {
  const next: MercProjectile[] = [];
  for (const p of projectiles) {
    p.age += dt;
    if (p.kind === 'mud_glob') {
      const t = Math.min(1, p.age / Math.max(0.05, p.lifetime));
      const sx = p.startX ?? p.x;
      const sy = p.startY ?? p.y;
      const tx = p.targetX ?? p.x + p.vx * p.lifetime;
      const ty = p.targetY ?? p.y + p.vy * p.lifetime;
      p.x = sx + (tx - sx) * t;
      p.y = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 58;
      if (t < 1) { next.push(p); continue; }
      pushEffect({ id: allocId(), kind: 'mud_splash', x: tx, y: ty, radius: Math.max(30, p.splashRadius * 0.45), age: 0, lifetime: 0.36 });
      const zone = spawnMudZone(
        bus,
        {
          id: allocId(), attackerId: p.attackerId, x: tx, y: ty, radius: p.splashRadius,
          damage: 0, damageType: p.damageType, critChancePercent: 0, critDamagePercent: 100,
          slowPercent: p.slowPercent, slowDuration: p.slowDuration, tickTimer: 0.55,
          age: 0, lifetime: Math.max(2.5, p.slowDuration + 1.5),
        },
        targets
      );
      pushMudZone?.(zone);
      continue;
    }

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
