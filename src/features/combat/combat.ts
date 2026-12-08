import combatStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type { FacingDirection, ProjectileKind, TargetSnapshot } from '../../shared/types';

export interface ActiveProjectile {
  id: number;
  type: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  direction: FacingDirection;
  damage: number;
  pierceLeft: number;
  hitRadius: number;
  splashRadius: number;
  age: number;
  lifetime: number;
  kind: 'linear' | 'sky_drop' | 'beam';
  groundY: number;
  targetY: number;
  hitTargetIds: Set<number>;
  beamTicks: number;
}

export interface EnemyProjectile {
  id: number;
  kind: 'stone';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  age: number;
  duration: number;
  damage: number;
  rotation: number;
}

export interface ActiveEffect {
  id: number;
  type:
    | 'ice_rain_impact'
    | 'fire_explosion'
    | 'light_rain'
    | 'light_impact'
    | 'boss_slime_slam'
    | 'boss_ghost_slash';
  x: number;
  y: number;
  direction: FacingDirection;
  age: number;
  lifetime: number;
}

interface ProjectileStatEntry {
  speed: number;
  damage: number;
  pierce: number;
  hitRadius: number;
  splashRadius?: number;
  lifetime: number;
  kind: 'linear' | 'sky_drop' | 'beam';
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function getTargetCapsule(target: TargetSnapshot): {
  topY: number;
  bottomY: number;
  centerY: number;
} {
  const bottomY = target.y - target.hoverHeight - target.hitboxOffsetY;
  const topY = bottomY - target.hitboxHeight;
  return { topY, bottomY, centerY: (topY + bottomY) * 0.5 };
}

function segmentToVerticalSegmentDistance(
  tx: number,
  yMin: number,
  yMax: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const minEndpointDist = Math.min(
    pointToSegmentDistance(tx, yMin, ax, ay, bx, by),
    pointToSegmentDistance(tx, yMax, ax, ay, bx, by)
  );
  const dx = bx - ax;
  if (Math.abs(dx) < 1e-6) {
    const segMinY = Math.min(ay, by);
    const segMaxY = Math.max(ay, by);
    if (segMaxY >= yMin && segMinY <= yMax) {
      return Math.min(minEndpointDist, Math.abs(ax - tx));
    }
    return minEndpointDist;
  }
  const tX = Math.max(0, Math.min(1, (tx - ax) / dx));
  const yAtTx = ay + tX * (by - ay);
  if (yAtTx >= yMin && yAtTx <= yMax) {
    return Math.min(minEndpointDist, Math.abs(ax + tX * dx - tx));
  }
  return minEndpointDist;
}

export class CombatSystem {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private projectiles: ActiveProjectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private effects: ActiveEffect[] = [];
  private targets: TargetSnapshot[] = [];
  private nextId = 1;
  private totalFired = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number) {
    this.bus = bus;
    this.stageWidth = stageWidth;

    this.unsubscribers.push(
      this.bus.on('player:projectile_spawned', (payload) => this.spawnProjectile(payload)),
      this.bus.on('enemy:projectile_spawned', (payload) => this.spawnEnemyProjectile(payload)),
      this.bus.on('enemy:boss_attacked', ({ kind, x, y }) => {
        this.effects.push({
          id: this.nextId++,
          type: kind === 'slime_boss' ? 'boss_slime_slam' : 'boss_ghost_slash',
          x: x + (kind === 'slime_boss' ? 32 : 36),
          y: kind === 'slime_boss' ? y - 4 : y - 34,
          direction: 1,
          age: 0,
          lifetime: kind === 'slime_boss' ? 0.65 : 0.6,
        });
      }),
      this.bus.on('level:reset_enemies', () => {
        this.enemyProjectiles = [];
        this.effects = [];
      }),
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.targets = targets;
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getProjectiles(): readonly ActiveProjectile[] {
    return this.projectiles;
  }

  getEnemyProjectiles(): readonly EnemyProjectile[] {
    return this.enemyProjectiles;
  }

  getEffects(): readonly ActiveEffect[] {
    return this.effects;
  }

  private spawnEnemyProjectile(payload: {
    kind: 'stone';
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    damage: number;
    speed: number;
  }): void {
    const dist = Math.hypot(payload.targetX - payload.x, payload.targetY - payload.y);
    const duration = Math.max(0.5, dist / Math.max(180, payload.speed));
    this.enemyProjectiles.push({
      id: this.nextId++,
      kind: payload.kind,
      startX: payload.x,
      startY: payload.y,
      targetX: payload.targetX,
      targetY: payload.targetY,
      x: payload.x,
      y: payload.y,
      age: 0,
      duration,
      damage: payload.damage,
      rotation: 0,
    });
  }

  private spawnProjectile(payload: {
    projectileType: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    angle: number;
    aimX: number;
    aimY: number;
    damage: number;
    groundY: number;
  }): void {
    const stat = (combatStats.projectiles as Record<string, ProjectileStatEntry>)[
      payload.projectileType
    ];
    if (!stat) return;

    this.totalFired++;
    this.bus.emit('combat:projectile_fired_count', { totalFired: this.totalFired });

    if (stat.kind === 'sky_drop') {
      const dropX = payload.aimX;
      const dropY = payload.aimY;
      this.projectiles.push({
        id: this.nextId++,
        type: payload.projectileType,
        x: dropX + 75,
        y: dropY - 270,
        vx: -120,
        vy: stat.speed,
        angle: Math.PI,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: stat.splashRadius ?? 0,
        age: 0,
        lifetime: stat.lifetime,
        kind: 'sky_drop',
        groundY: payload.groundY,
        targetY: dropY,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });
      return;
    }

    if (stat.kind === 'beam') {
      this.projectiles.push({
        id: this.nextId++,
        type: payload.projectileType,
        x: payload.x,
        y: payload.y,
        vx: 0,
        vy: 0,
        angle: payload.angle,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: 0,
        age: 0,
        lifetime: stat.lifetime,
        kind: 'beam',
        groundY: payload.groundY,
        targetY: payload.aimY,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });

      this.effects.push(
        {
          id: this.nextId++,
          type: 'light_rain',
          x: payload.aimX,
          y: payload.aimY - 46,
          direction: payload.direction,
          age: 0,
          lifetime: 0.72,
        },
        {
          id: this.nextId++,
          type: 'light_impact',
          x: payload.aimX,
          y: payload.aimY,
          direction: payload.direction,
          age: 0,
          lifetime: 0.85,
        }
      );
      return;
    }

    const vx = Math.cos(payload.angle) * stat.speed;
    const vy = Math.sin(payload.angle) * stat.speed;

    this.projectiles.push({
      id: this.nextId++,
      type: payload.projectileType,
      x: payload.x,
      y: payload.y,
      vx,
      vy,
      angle: payload.angle,
      direction: payload.direction,
      damage: payload.damage || stat.damage,
      pierceLeft: stat.pierce,
      hitRadius: stat.hitRadius,
      splashRadius: stat.splashRadius ?? 0,
      age: 0,
      lifetime: stat.lifetime,
      kind: 'linear',
      groundY: payload.groundY,
      targetY: payload.aimY,
      hitTargetIds: new Set(),
      beamTicks: 0,
    });
  }

  update(dt: number): void {
    if (this.paused) return;

    const survivingProjectiles: ActiveProjectile[] = [];

    for (const proj of this.projectiles) {
      const prevX = proj.x;
      const prevY = proj.y;
      proj.age += dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.kind === 'linear') {
        for (const target of this.targets) {
          if (!target.alive || proj.hitTargetIds.has(target.id)) continue;
          const cap = getTargetCapsule(target);
          const dist = segmentToVerticalSegmentDistance(
            target.x,
            cap.topY,
            cap.bottomY,
            prevX,
            prevY,
            proj.x,
            proj.y
          );
          if (dist <= proj.hitRadius + target.radius) {
            proj.hitTargetIds.add(target.id);
            proj.pierceLeft--;
            this.bus.emit('combat:projectile_hit', {
              targetId: target.id,
              damage: proj.damage,
              projectileType: proj.type,
              x: target.x,
              y: cap.centerY,
            });

            if (proj.type === 'fire_phoenix') {
              this.effects.push({
                id: this.nextId++,
                type: 'fire_explosion',
                x: target.x,
                y: cap.centerY,
                direction: proj.direction,
                age: 0,
                lifetime: 0.55,
              });
              for (const splashTarget of this.targets) {
                if (!splashTarget.alive || splashTarget.id === target.id) continue;
                const splashCap = getTargetCapsule(splashTarget);
                const clampedSplashY = Math.max(
                  splashCap.topY,
                  Math.min(splashCap.bottomY, cap.centerY)
                );
                if (Math.hypot(splashTarget.x - target.x, clampedSplashY - cap.centerY) <= proj.splashRadius) {
                  this.bus.emit('combat:projectile_hit', {
                    targetId: splashTarget.id,
                    damage: Math.round(proj.damage * 0.65),
                    projectileType: proj.type,
                    x: splashTarget.x,
                    y: splashCap.centerY,
                  });
                }
              }
            }

            if (proj.pierceLeft <= 0) break;
          }
        }
      } else if (proj.kind === 'sky_drop') {
        if (proj.y >= proj.targetY && proj.hitTargetIds.size === 0) {
          this.effects.push({
            id: this.nextId++,
            type: 'ice_rain_impact',
            x: proj.x,
            y: proj.targetY,
            direction: proj.direction,
            age: 0,
            lifetime: 0.55,
          });
          for (const target of this.targets) {
            if (!target.alive) continue;
            const cap = getTargetCapsule(target);
            const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, proj.targetY));
            if (Math.hypot(target.x - proj.x, clampedY - proj.targetY) <= proj.hitRadius + target.radius) {
              proj.hitTargetIds.add(target.id);
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                damage: proj.damage,
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
              });
            }
          }
          proj.pierceLeft = 0;
        }
      } else if (proj.kind === 'beam') {
        const tickInterval = 0.22;
        const expectedTicks = Math.floor(proj.age / tickInterval) + 1;
        if (expectedTicks > proj.beamTicks) {
          proj.beamTicks = expectedTicks;
          const beamEndX = proj.x + Math.cos(proj.angle) * 1100;
          const beamEndY = proj.y + Math.sin(proj.angle) * 1100;
          for (const target of this.targets) {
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
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                damage: Math.round(proj.damage / 3),
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
              });
            }
          }
        }
      }

      const outOfBounds =
        proj.x < -180 || proj.x > this.stageWidth + 180 || proj.y < -360 || proj.y > 760;
      if (proj.age < proj.lifetime && !outOfBounds && (proj.kind === 'beam' || proj.pierceLeft > 0)) {
        survivingProjectiles.push(proj);
      }
    }

    // Update parabolic thrown stones from ranged enemies
    const survivingEnemyProj: EnemyProjectile[] = [];
    for (const ep of this.enemyProjectiles) {
      ep.age += dt;
      const t = Math.min(1, ep.age / ep.duration);
      ep.x = ep.startX + (ep.targetX - ep.startX) * t;
      const linearY = ep.startY + (ep.targetY - ep.startY) * t;
      const arcOffset = 4 * 58 * t * (1 - t); // smooth parabolic arc
      ep.y = linearY - arcOffset;
      ep.rotation += dt * 9;

      if (t >= 1) {
        this.bus.emit('level:target_attacked_player', { damage: ep.damage });
      } else {
        survivingEnemyProj.push(ep);
      }
    }

    this.projectiles = survivingProjectiles;
    this.enemyProjectiles = survivingEnemyProj;
    this.effects = this.effects
      .map((ef) => ({ ...ef, age: ef.age + dt }))
      .filter((ef) => ef.age < ef.lifetime);
  }
}
