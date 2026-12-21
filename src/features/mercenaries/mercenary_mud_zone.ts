import type { EventBus } from '../../shared/event_bus';
import type { DamageType, TargetSnapshot } from '../../shared/types';
import { emitMercHit } from './mercenary_projectiles';

export interface MercMudZone {
  id: number;
  attackerId: string;
  x: number;
  y: number;
  radius: number;
  damage: number;
  damageType: DamageType;
  critChancePercent: number;
  critDamagePercent: number;
  slowPercent: number;
  slowDuration: number;
  tickTimer: number;
  age: number;
  lifetime: number;
}

const MUD_TICK_INTERVAL = 0.55;

export function isGroundedTarget(t: TargetSnapshot): boolean {
  return t.alive && !t.stealthed && t.hoverHeight <= 42;
}

function applyMudTick(bus: EventBus, zone: MercMudZone, targets: readonly TargetSnapshot[], damageScale: number): void {
  const tickDamage = Math.max(1, Math.round(zone.damage * damageScale));
  const unitRef = {
    id: zone.attackerId,
    damage: tickDamage,
    damageType: zone.damageType,
    critChancePercent: zone.critChancePercent,
    critDamagePercent: zone.critDamagePercent,
  };
  for (const t of targets) {
    if (!isGroundedTarget(t)) continue;
    const dx = t.x - zone.x;
    const dy = (t.y - zone.y) * 1.45;
    if (Math.hypot(dx, dy) <= zone.radius + t.radius * 0.5) {
      emitMercHit(bus, unitRef, t, 'mage_bolt', {
        slowPercent: zone.slowPercent,
        slowDuration: zone.slowDuration,
      });
    }
  }
}

export function spawnMudZone(
  bus: EventBus,
  zone: MercMudZone,
  targets: readonly TargetSnapshot[]
): MercMudZone {
  applyMudTick(bus, zone, targets, 1);
  return { ...zone, tickTimer: MUD_TICK_INTERVAL };
}

export function stepMercMudZones(
  bus: EventBus,
  zones: MercMudZone[],
  targets: readonly TargetSnapshot[],
  dt: number
): MercMudZone[] {
  const next: MercMudZone[] = [];
  for (const z of zones) {
    z.age += dt;
    if (z.age >= z.lifetime) continue;
    z.tickTimer -= dt;
    if (z.tickTimer <= 0) {
      z.tickTimer += MUD_TICK_INTERVAL;
      applyMudTick(bus, z, targets, 0.5);
    }
    next.push(z);
  }
  return next;
}

export function renderMercMudZones(ctx: CanvasRenderingContext2D, zones: readonly MercMudZone[]): void {
  for (const z of zones) {
    const fadeOut = z.age > z.lifetime - 0.6 ? Math.max(0, (z.lifetime - z.age) / 0.6) : 1;
    const growIn = Math.min(1, z.age / 0.18);
    const rx = z.radius * (0.72 + 0.28 * growIn);
    const ry = rx * 0.34;
    ctx.save();
    ctx.globalAlpha = 0.86 * fadeOut;

    const grad = ctx.createRadialGradient(z.x, z.y, rx * 0.12, z.x, z.y, rx);
    grad.addColorStop(0, 'rgba(62, 39, 24, 0.9)');
    grad.addColorStop(0.62, 'rgba(92, 60, 36, 0.78)');
    grad.addColorStop(1, 'rgba(68, 43, 25, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(120, 82, 52, ${0.55 * fadeOut})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, rx * 0.88, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Animated mud bubbles
    for (let i = 0; i < 4; i++) {
      const phase = (z.age * 1.4 + i * 0.31) % 1;
      const angle = i * 1.7 + 0.4;
      const bx = z.x + Math.cos(angle) * rx * 0.48;
      const by = z.y + Math.sin(angle) * ry * 0.46;
      const br = 2.5 + phase * 4.5;
      ctx.strokeStyle = `rgba(168, 128, 88, ${(1 - phase) * 0.65 * fadeOut})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
