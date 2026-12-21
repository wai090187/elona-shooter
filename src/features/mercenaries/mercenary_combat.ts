import type { EventBus } from '../../shared/event_bus';
import type { MercenaryKind } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import levelStats from '../levels/stats.json';
import { isGroundedTarget, type MercMudZone } from './mercenary_mud_zone';
import { emitMercHit, stepMercProjectiles } from './mercenary_projectiles';
export { emitMercHit, stepMercProjectiles };
export type { MercMudZone } from './mercenary_mud_zone';

export interface MercProjectile {
  id: number;
  attackerId: string;
  kind: 'arrow' | 'dark_fireball' | 'mud_glob';
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX?: number;
  startY?: number;
  targetX?: number;
  targetY?: number;
  damage: number;
  damageType: DamageType;
  critChancePercent: number;
  critDamagePercent: number;
  splashRadius: number;
  slowPercent: number;
  slowDuration: number;
  age: number;
  lifetime: number;
  hitRadius: number;
}

export interface MercEffect {
  id: number;
  kind: 'dark_splash' | 'mud_splash' | 'slash';
  x: number;
  y: number;
  radius: number;
  age: number;
  lifetime: number;
}

export interface MercCombatUnit {
  id: string;
  kind: MercenaryKind;
  x: number;
  y: number;
  damage: number;
  damageType: DamageType;
  range: number;
  critChancePercent: number;
  critDamagePercent: number;
}

export function getMercSlotPosition(slotIndex: number): { x: number; y: number } {
  const ys = [332, 376, 420, 464, 502];
  const xs = [972, 956, 976, 956, 972];
  const idx = Math.max(0, Math.min(4, slotIndex));
  return { x: xs[idx] ?? levelStats.barricadeX - 66, y: ys[idx] ?? levelStats.groundY };
}

export function clampMercPosition(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(70, Math.min(levelStats.barricadeX - 36, Math.round(x))),
    y: Math.max(levelStats.laneTopY + 30, Math.min(levelStats.laneBottomY - 12, Math.round(y))),
  };
}

export function executeMercAttack(params: {
  bus: EventBus;
  unit: MercCombatUnit;
  targets: readonly TargetSnapshot[];
  allocId: () => number;
  pushProjectile: (p: MercProjectile) => void;
  pushEffect: (e: MercEffect) => void;
  pushMudZone?: (z: MercMudZone) => void;
}): boolean {
  const { bus, unit, targets, allocId, pushProjectile, pushEffect, pushMudZone } = params;
  const base = runtimeConfig.mercenaries.units[unit.kind];

  if (base.role === 'melee') {
    const inRange = targets
      .filter((t) => isGroundedTarget(t) && Math.hypot(t.x - unit.x, t.y - unit.y) <= unit.range)
      .sort((a, b) => Math.hypot(a.x - unit.x, a.y - unit.y) - Math.hypot(b.x - unit.x, b.y - unit.y));
    if (inRange.length === 0) return false;
    const count = Math.max(1, base.pierceCount ?? 1);
    const chosen = inRange.slice(0, count);
    for (const t of chosen) {
      emitMercHit(bus, unit, t, 'sword_slash', { stunDuration: base.stunDuration });
    }
    pushEffect({ id: allocId(), kind: 'slash', x: chosen[0].x, y: chosen[0].y - 24, radius: unit.kind === 'lancer' ? 38 : 22, age: 0, lifetime: 0.22 });
    return true;
  }

  if (unit.kind === 'dark_mage') {
    const groundedInRange = targets
      .filter((t) => isGroundedTarget(t) && Math.hypot(t.x - unit.x, t.y - unit.y) <= unit.range)
      .sort((a, b) => b.x - a.x);
    if (groundedInRange.length === 0) return false;
    const primary = groundedInRange[0];
    const startX = unit.x - 18;
    const startY = unit.y - 38;
    const dist = Math.hypot(primary.x - startX, primary.y - startY);
    const flightTime = Math.max(0.18, Math.min(0.85, dist / 460));
    pushProjectile({
      id: allocId(), attackerId: unit.id, kind: 'mud_glob',
      x: startX, y: startY, startX, startY, targetX: primary.x, targetY: primary.y,
      vx: (primary.x - startX) / flightTime, vy: (primary.y - startY) / flightTime,
      damage: 0, damageType: unit.damageType,
      critChancePercent: 0, critDamagePercent: 100,
      splashRadius: base.splashRadius ?? 96,
      slowPercent: base.slowPercent ?? 30, slowDuration: base.slowDuration ?? 2.5,
      age: 0, lifetime: flightTime, hitRadius: 12,
    });
    void pushMudZone;
    return true;
  }

  const inRange = targets
    .filter((t) => t.alive && !t.stealthed && Math.hypot(t.x - unit.x, t.y - unit.y) <= unit.range + t.radius)
    .sort((a, b) => Math.abs(unit.x - a.x) - Math.abs(unit.x - b.x));
  if (inRange.length === 0) return false;

  const primary = inRange[0];
  const originX = unit.x - 16;
  const originY = unit.y - 34;
  const baseAngle = Math.atan2(primary.y - primary.hoverHeight - 24 - originY, primary.x - originX);
  const arrows = Math.max(1, base.projectileCount ?? 3);
  const speed = 640;
  for (let i = 0; i < arrows; i++) {
    const spread = (i - (arrows - 1) / 2) * 0.085;
    const angle = baseAngle + spread;
    pushProjectile({
      id: allocId(), attackerId: unit.id, kind: 'arrow', x: originX, y: originY,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage: unit.damage, damageType: unit.damageType,
      critChancePercent: unit.critChancePercent, critDamagePercent: unit.critDamagePercent,
      splashRadius: 0, slowPercent: 0, slowDuration: 0, age: 0, lifetime: 1.25, hitRadius: 10,
    });
  }
  return true;
}
