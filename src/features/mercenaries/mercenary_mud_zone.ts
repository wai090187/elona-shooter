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
  const tickDamage = zone.damage <= 0 ? 0 : Math.max(1, Math.round(zone.damage * damageScale));
  const unitRef = {
    id: zone.attackerId,
    damage: tickDamage,
    damageType: zone.damageType,
    critChancePercent: zone.damage <= 0 ? 0 : zone.critChancePercent,
    critDamagePercent: zone.damage <= 0 ? 100 : zone.critDamagePercent,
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
    grad.addColorStop(0, 'rgba(66, 48, 22, 0.94)');
    grad.addColorStop(0.62, 'rgba(102, 82, 34, 0.85)');
    grad.addColorStop(1, 'rgba(72, 56, 24, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(138, 118, 52, ${0.65 * fadeOut})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, rx * 0.88, ry * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Animated mud bubbles and flecks matching sprite sheet
    for (let i = 0; i < 4; i++) {
      const phase = (z.age * 1.5 + i * 0.31) % 1;
      const angle = i * 1.65 + 0.45;
      const bx = z.x + Math.cos(angle) * rx * 0.48;
      const by = z.y + Math.sin(angle) * ry * 0.45;
      const br = 2.5 + phase * 4;
      ctx.fillStyle = `rgba(166, 146, 68, ${(1 - phase) * 0.65 * fadeOut})`;
      ctx.fillRect(Math.round(bx - br * 0.5), Math.round(by - br * 0.4), Math.round(br), Math.round(br * 0.8));
    }

    // 3 blue pixel-art downward slow arrows bobbing above puddle
    const arrows = [-0.42, 0, 0.42];
    for (let i = 0; i < arrows.length; i++) {
      const ax = Math.round(z.x + rx * arrows[i]);
      const bob = Math.sin(z.age * 5.2 + i * 1.9) * 3.5;
      const ay = Math.round(z.y - (i === 1 ? 18 : 26) + bob);
      ctx.globalAlpha = 0.9 * fadeOut;
      ctx.fillStyle = i === 1 ? '#818cf8' : '#60a5fa';
      ctx.fillRect(ax - 1.5, ay - 8, 3, 8);
      ctx.fillRect(ax - 4.5, ay - 1, 9, 2.5);
      ctx.fillRect(ax - 2.5, ay + 1.5, 5, 2.5);
      ctx.fillRect(ax - 1, ay + 4, 2, 2);
    }
    ctx.restore();
  }
}
