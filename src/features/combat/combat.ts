import levelStats from '../levels/stats.json';
import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type {
  DamageType,
  EnemyProjectileKind,
  FacingDirection,
  ProjectileKind,
  TargetSnapshot,
} from '../../shared/types';

function isAirborneTarget(target: TargetSnapshot): boolean {
  return target.hoverHeight >= 60 || target.kind === 'bird' || target.kind === 'bird_big';
}

function clampGroundY(y: number): number {
  return Math.max(levelStats.laneTopY, Math.min(levelStats.laneBottomY, y));
}

export interface ActiveProjectile {
  id: number;
  attackerId: string;
  type: ProjectileKind;
  damageType: DamageType;
  x: number;
  y: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  angle: number;
  direction: FacingDirection;
  damage: number;
  critChancePercent: number;
  critDamagePercent: number;
  pierceLeft: number;
  hitRadius: number;
  splashRadius: number;
  knockbackX: number;
  dotDps: number;
  dotDuration: number;
  slowPercent: number;
  slowDuration: number;
  age: number;
  lifetime: number;
  maxRange: number;
  kind:
    | 'linear'
    | 'sky_drop'
    | 'beam'
    | 'flame'
    | 'grenade'
    | 'crosshair'
    | 'chain'
    | 'ground_zone'
    | 'aoe_burst';
  groundY: number;
  targetX: number;
  targetY: number;
  flightDuration: number;
  fuseTimer: number;
  landed: boolean;
  hitTargetIds: Set<number>;
  beamTicks: number;
}

export interface EnemyProjectile {
  id: number;
  kind: EnemyProjectileKind;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  laneY: number;
  targetHeroId?: string;
  hitsWall?: boolean;
  x: number;
  y: number;
  age: number;
  duration: number;
  damage: number;
  damageType: DamageType;
  rotation: number;
}

export interface ActiveEffect {
  id: number;
  type:
    | 'ice_rain_impact'
    | 'fire_explosion'
    | 'bazooka_explosion'
    | 'grenade_explosion'
    | 'enemy_bomb_explosion'
    | 'enemy_fireball_impact'
    | 'muzzle_gun_burst'
    | 'muzzle_pierce_rail'
    | 'pierce_hit_spark'
    | 'bullet_crosshair_impact'
    | 'muzzle_shotgun'
    | 'light_rain'
    | 'light_impact'
    | 'boss_slime_slam'
    | 'boss_ghost_slash'
    | 'weak_spot_crit'
    | 'sword_slash_arc'
    | 'sword_fire_arc'
    | 'sword_tornado_ring'
    | 'sword_lightning_bolt'
    | 'sword_combo_slash'
    | 'sword_pillar_shock'
    | 'mage_bolt_splash'
    | 'mage_lightning_chain'
    | 'mage_frozen_impact'
    | 'mage_lightning_strike_impact'
    | 'pala_normal_cleave'
    | 'pala_shield_aura'
    | 'pala_shield_bash_fx'
    | 'pala_holy_jump_fx'
    | 'pala_immortal_fx';
  x: number;
  y: number;
  direction: FacingDirection;
  comboStep?: 1 | 2 | 3;
  length?: number;
  radius?: number;
  chainPoints?: Array<{ x: number; y: number }>;
  age: number;
  lifetime: number;
}

interface ProjectileStatEntry {
  speed: number;
  damage: number;
  damageType?: DamageType;
  pierce: number;
  hitRadius: number;
  splashRadius?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  fuseSeconds?: number;
  lifetime: number;
  maxRange?: number;
  kind:
    | 'linear'
    | 'sky_drop'
    | 'beam'
    | 'flame'
    | 'grenade'
    | 'crosshair'
    | 'chain'
    | 'ground_zone'
    | 'aoe_burst';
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
  private enemyTargets: TargetSnapshot[] = [];
  private bossTargets: TargetSnapshot[] = [];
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
      this.bus.on('player:melee_attack', ({ kind, x, y, direction, radius, comboStep }) => {
        if (kind === 'sword_slash') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_slash_arc',
            x,
            y,
            direction,
            age: 0,
            lifetime: 0.24,
          });
        } else if (kind === 'sword_fire') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_fire_arc',
            x,
            y,
            direction,
            age: 0,
            lifetime: 0.36,
          });
        } else if (kind === 'sword_tornado') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_tornado_ring',
            x,
            y,
            direction,
            length: radius,
            age: 0,
            lifetime: 0.45,
          });
        } else if (kind === 'sword_lightning') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_lightning_bolt',
            x,
            y,
            direction,
            length: radius,
            age: 0,
            lifetime: 0.34,
          });
        } else if (kind === 'sword_wave') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_combo_slash',
            x,
            y,
            direction,
            comboStep: comboStep ?? 1,
            age: 0,
            lifetime: comboStep === 3 ? 0.34 : 0.24,
          });
        } else if (kind === 'sword_pillar') {
          this.effects.push({
            id: this.nextId++,
            type: 'sword_pillar_shock',
            x,
            y,
            direction,
            age: 0,
            lifetime: 0.56,
          });
        } else if (kind === 'pala_normal') {
          this.effects.push({
            id: this.nextId++,
            type: 'pala_normal_cleave',
            x,
            y,
            direction,
            radius,
            age: 0,
            lifetime: 0.28,
          });
        } else if (kind === 'pala_shield') {
          this.effects.push({
            id: this.nextId++,
            type: 'pala_shield_aura',
            x,
            y,
            direction,
            radius,
            age: 0,
            lifetime: 0.48,
          });
        } else if (kind === 'pala_shield_bash') {
          this.effects.push({
            id: this.nextId++,
            type: 'pala_shield_bash_fx',
            x,
            y,
            direction,
            length: radius,
            age: 0,
            lifetime: 0.34,
          });
        } else if (kind === 'pala_holy_jump') {
          this.effects.push({
            id: this.nextId++,
            type: 'pala_holy_jump_fx',
            x,
            y,
            direction,
            length: radius,
            comboStep: comboStep ?? 2,
            age: 0,
            lifetime: (comboStep ?? 2) >= 2 ? 0.48 : 0.26,
          });
        } else if (kind === 'pala_immortal') {
          this.effects.push({
            id: this.nextId++,
            type: 'pala_immortal_fx',
            x,
            y,
            direction,
            radius,
            age: 0,
            lifetime: 0.6,
          });
        }
      }),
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
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.effects = [];
      }),
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.enemyTargets = targets;
        this.targets = [...this.enemyTargets, ...this.bossTargets];
      }),
      this.bus.on('level:bosses_updated', ({ targets }) => {
        this.bossTargets = targets;
        this.targets = [...this.enemyTargets, ...this.bossTargets];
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
    kind: EnemyProjectileKind;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    laneY?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
    damage: number;
    damageType?: DamageType;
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
      laneY: payload.laneY ?? payload.targetY,
      targetHeroId: payload.targetHeroId,
      hitsWall: payload.hitsWall,
      x: payload.x,
      y: payload.y,
      age: 0,
      duration,
      damage: payload.damage,
      damageType: payload.damageType ?? 'crush',
      rotation: 0,
    });
  }

  private spawnProjectile(payload: {
    attackerId: string;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    angle: number;
    aimX: number;
    aimY: number;
    damage: number;
    damageType?: DamageType;
    groundY: number;
    critChancePercent?: number;
    critDamagePercent?: number;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    chainCount?: number;
    fuseSeconds?: number;
    useLinearBullet?: boolean;
    maxRange?: number;
  }): void {
    const stat = (runtimeConfig.projectiles as Record<string, ProjectileStatEntry>)[
      payload.projectileType
    ];
    if (!stat) return;
    const damageType: DamageType = payload.damageType ?? stat.damageType ?? 'slash';
    const critChancePercent = Math.max(0, Math.min(100, payload.critChancePercent ?? 0));
    const critDamagePercent = Math.max(100, payload.critDamagePercent ?? 150);
    const slowPercent = payload.slowPercent ?? stat.slowPercent ?? 0;
    const slowDuration = payload.slowDuration ?? stat.slowDuration ?? 0;
    const configuredRange = Math.max(0, payload.maxRange ?? stat.maxRange ?? 0);

    this.totalFired++;
    this.bus.emit('combat:projectile_fired_count', { totalFired: this.totalFired });

    if (payload.projectileType === 'bullet') {
      this.effects.push({
        id: this.nextId++,
        type: 'muzzle_gun_burst',
        x: payload.x,
        y: payload.y,
        direction: payload.direction,
        age: 0,
        lifetime: 0.08,
      });
    } else if (payload.projectileType === 'gun_pierce_small') {
      this.effects.push({
        id: this.nextId++,
        type: 'muzzle_pierce_rail',
        x: payload.x,
        y: payload.y,
        direction: payload.direction,
        age: 0,
        lifetime: 0.24,
      });
    } else if (payload.projectileType === 'shotgun_pellet') {
      this.effects.push({
        id: this.nextId++,
        type: 'muzzle_shotgun',
        x: payload.x,
        y: payload.y,
        direction: payload.direction,
        age: 0,
        lifetime: 0.16,
      });
    }

    if (stat.kind === 'sky_drop') {
      let dropX = payload.aimX;
      let dropY = payload.aimY;
      if (configuredRange > 0) {
        const dx = dropX - payload.x;
        const dy = dropY - payload.y;
        const dist = Math.hypot(dx, dy);
        if (dist > configuredRange && dist > 1e-6) {
          const ratio = configuredRange / dist;
          dropX = payload.x + dx * ratio;
          dropY = payload.y + dy * ratio;
        }
      }
      this.projectiles.push({
        id: this.nextId++,
        attackerId: payload.attackerId,
        type: payload.projectileType,
        damageType,
        x: dropX + 75,
        y: dropY - 270,
        startX: dropX + 75,
        startY: dropY - 270,
        vx: -120,
        vy: stat.speed,
        angle: Math.PI,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        critChancePercent,
        critDamagePercent,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: stat.splashRadius ?? 0,
        knockbackX: payload.knockbackX ?? stat.knockbackX ?? 0,
        dotDps: payload.dotDps ?? stat.dotDps ?? 0,
        dotDuration: payload.dotDuration ?? stat.dotDuration ?? 0,
        slowPercent,
        slowDuration,
        age: 0,
        lifetime: stat.lifetime,
        maxRange: 0,
        kind: 'sky_drop',
        groundY: payload.groundY,
        targetX: dropX,
        targetY: dropY,
        flightDuration: 0,
        fuseTimer: 0,
        landed: false,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });
      return;
    }

    if (stat.kind === 'beam') {
      const beamLength = configuredRange > 0 ? configuredRange : 1550;
      this.projectiles.push({
        id: this.nextId++,
        attackerId: payload.attackerId,
        type: payload.projectileType,
        damageType,
        x: payload.x,
        y: payload.y,
        startX: payload.x,
        startY: payload.y,
        vx: 0,
        vy: 0,
        angle: payload.angle,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        critChancePercent,
        critDamagePercent,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: 0,
        knockbackX: 0,
        dotDps: 0,
        dotDuration: 0,
        slowPercent,
        slowDuration,
        age: 0,
        lifetime: stat.lifetime,
        maxRange: beamLength,
        kind: 'beam',
        groundY: payload.groundY,
        targetX: payload.aimX,
        targetY: payload.aimY,
        flightDuration: 0,
        fuseTimer: 0,
        landed: false,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });

      if (payload.projectileType === 'light_beam') {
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
      }
      return;
    }

    if (stat.kind === 'chain') {
      this.resolveChainHit(
        payload,
        stat,
        damageType,
        critChancePercent,
        critDamagePercent
      );
      return;
    }

    if (stat.kind === 'aoe_burst') {
      if (payload.projectileType === 'mage_lightning_strike') {
        const groundY = clampGroundY(payload.aimY);
        this.projectiles.push({
          id: this.nextId++,
          attackerId: payload.attackerId,
          type: payload.projectileType,
          damageType,
          x: payload.aimX,
          y: groundY,
          startX: payload.x,
          startY: payload.y,
          vx: 0,
          vy: 0,
          angle: payload.angle,
          direction: payload.direction,
          damage: payload.damage || stat.damage,
          critChancePercent,
          critDamagePercent,
          pierceLeft: stat.pierce,
          hitRadius: stat.hitRadius,
          splashRadius: 0,
          knockbackX: 0,
          dotDps: 0,
          dotDuration: 0,
          slowPercent: 0,
          slowDuration: 0,
          age: 0,
          lifetime: Math.max(1.25, stat.lifetime || 1.25),
          maxRange: 0,
          kind: 'aoe_burst',
          groundY: payload.groundY,
          targetX: payload.aimX,
          targetY: groundY,
          flightDuration: 0,
          fuseTimer: 0,
          landed: true,
          hitTargetIds: new Set(),
          beamTicks: 0,
        });
        return;
      }
      this.resolveAoeBurstHit(
        payload,
        stat,
        damageType,
        critChancePercent,
        critDamagePercent
      );
      return;
    }

    if (stat.kind === 'ground_zone') {
      const groundAimY = clampGroundY(payload.aimY);
      this.projectiles.push({
        id: this.nextId++,
        attackerId: payload.attackerId,
        type: payload.projectileType,
        damageType,
        x: payload.aimX,
        y: groundAimY,
        startX: payload.x,
        startY: payload.y,
        vx: 0,
        vy: 0,
        angle: payload.angle,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        critChancePercent,
        critDamagePercent,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: 0,
        knockbackX: 0,
        dotDps: payload.dotDps ?? stat.dotDps ?? 16,
        dotDuration: payload.dotDuration ?? stat.dotDuration ?? 4.5,
        slowPercent: 0,
        slowDuration: 0,
        age: 0,
        lifetime: payload.dotDuration ?? stat.lifetime,
        maxRange: 0,
        kind: 'ground_zone',
        groundY: payload.groundY,
        targetX: payload.aimX,
        targetY: groundAimY,
        flightDuration: 0,
        fuseTimer: 0,
        landed: true,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });
      return;
    }

    if (stat.kind === 'grenade') {
      let targetX = payload.aimX;
      let targetY = payload.aimY;
      if (configuredRange > 0) {
        const dx = targetX - payload.x;
        const dy = targetY - payload.y;
        const d = Math.hypot(dx, dy);
        if (d > configuredRange && d > 1e-6) {
          const ratio = configuredRange / d;
          targetX = payload.x + dx * ratio;
          targetY = payload.y + dy * ratio;
        }
      }
      const dist = Math.hypot(targetX - payload.x, targetY - payload.y);
      const flightDuration = Math.max(0.28, Math.min(0.58, dist / Math.max(240, stat.speed)));
      const fuseSeconds = payload.fuseSeconds ?? stat.fuseSeconds ?? 1.0;
      this.projectiles.push({
        id: this.nextId++,
        attackerId: payload.attackerId,
        type: payload.projectileType,
        damageType,
        x: payload.x,
        y: payload.y,
        startX: payload.x,
        startY: payload.y,
        vx: 0,
        vy: 0,
        angle: payload.angle,
        direction: payload.direction,
        damage: payload.damage || stat.damage,
        critChancePercent,
        critDamagePercent,
        pierceLeft: stat.pierce,
        hitRadius: stat.hitRadius,
        splashRadius: stat.splashRadius ?? 96,
        knockbackX: 0,
        dotDps: 0,
        dotDuration: 0,
        slowPercent,
        slowDuration,
        age: 0,
        lifetime: flightDuration + fuseSeconds + 0.4,
        maxRange: 0,
        kind: 'grenade',
        groundY: payload.groundY,
        targetX,
        targetY,
        flightDuration,
        fuseTimer: fuseSeconds,
        landed: false,
        hitTargetIds: new Set(),
        beamTicks: 0,
      });
      return;
    }

    if (stat.kind === 'crosshair') {
      if (payload.useLinearBullet) {
        const vx = Math.cos(payload.angle) * stat.speed;
        const vy = Math.sin(payload.angle) * stat.speed;
        const bulletRange =
          configuredRange > 0 ? configuredRange : Math.round(this.stageWidth * (2 / 3));
        const rangeLifetime = bulletRange / Math.max(1, stat.speed);
        this.projectiles.push({
          id: this.nextId++,
          attackerId: payload.attackerId,
          type: payload.projectileType,
          damageType,
          x: payload.x,
          y: payload.y,
          startX: payload.x,
          startY: payload.y,
          vx,
          vy,
          angle: payload.angle,
          direction: payload.direction,
          damage: payload.damage || stat.damage,
          critChancePercent,
          critDamagePercent,
          pierceLeft: stat.pierce,
          hitRadius: stat.hitRadius,
          splashRadius: stat.splashRadius ?? 0,
          knockbackX: payload.knockbackX ?? stat.knockbackX ?? 0,
          dotDps: payload.dotDps ?? stat.dotDps ?? 0,
          dotDuration: payload.dotDuration ?? stat.dotDuration ?? 0,
          slowPercent,
          slowDuration,
          age: 0,
          lifetime: rangeLifetime,
          maxRange: bulletRange,
          kind: 'linear',
          groundY: payload.groundY,
          targetX: payload.aimX,
          targetY: payload.aimY,
          flightDuration: 0,
          fuseTimer: 0,
          landed: false,
          hitTargetIds: new Set(),
          beamTicks: 0,
        });
        return;
      }

      this.resolveCrosshairHit(
        payload,
        stat,
        damageType,
        critChancePercent,
        critDamagePercent,
        slowPercent,
        slowDuration
      );
      return;
    }

    const vx = Math.cos(payload.angle) * stat.speed;
    const vy = Math.sin(payload.angle) * stat.speed;
    const effectiveLifetime =
      configuredRange > 0 && stat.speed > 0 ? configuredRange / stat.speed : stat.lifetime;

    this.projectiles.push({
      id: this.nextId++,
      attackerId: payload.attackerId,
      type: payload.projectileType,
      damageType,
      x: payload.x,
      y: payload.y,
      startX: payload.x,
      startY: payload.y,
      vx,
      vy,
      angle: payload.angle,
      direction: payload.direction,
      damage: payload.damage || stat.damage,
      critChancePercent,
      critDamagePercent,
      pierceLeft: payload.projectileType === 'wind_volley' ? 1 : stat.pierce,
      hitRadius: stat.hitRadius,
      splashRadius: stat.splashRadius ?? 0,
      knockbackX: payload.knockbackX ?? stat.knockbackX ?? 0,
      dotDps: payload.dotDps ?? stat.dotDps ?? 0,
      dotDuration: payload.dotDuration ?? stat.dotDuration ?? 0,
      slowPercent,
      slowDuration,
      age: 0,
      lifetime: effectiveLifetime,
      maxRange: configuredRange,
      kind: stat.kind,
      groundY: payload.groundY,
      targetX: payload.aimX,
      targetY: payload.aimY,
      flightDuration: 0,
      fuseTimer: 0,
      landed: false,
      hitTargetIds: new Set(),
      beamTicks: 0,
    });
  }

  private resolveCrosshairHit(
    payload: {
      attackerId: string;
      projectileType: ProjectileKind;
      direction: FacingDirection;
      aimX: number;
      aimY: number;
      damage: number;
    },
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
    for (const target of this.targets) {
      if (!target.alive) continue;
      const cap = getTargetCapsule(target);
      const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, payload.aimY));
      const dist = Math.hypot(target.x - payload.aimX, clampedY - payload.aimY);
      if (dist <= stat.hitRadius + target.radius) {
        candidates.push({ target, cap, dist });
      }
    }
    if (candidates.length === 0) return;

    candidates.sort((a, b) => a.dist - b.dist);
    let pierceLeft = Math.max(1, stat.pierce);
    const baseDamage = payload.damage || stat.damage;
    for (const { target, cap } of candidates) {
      if (pierceLeft <= 0) break;
      pierceLeft--;
      const { finalDamage, isCrit } = this.rollCritDamage(baseDamage, {
        critChancePercent,
        critDamagePercent,
      });
      const adjustedDamage = computeArmorDamage(finalDamage, damageType, target.armorType);
      this.bus.emit('combat:projectile_hit', {
        targetId: target.id,
        attackerId: payload.attackerId,
        damage: adjustedDamage,
        damageType,
        damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
        projectileType: payload.projectileType,
        x: target.x,
        y: cap.centerY,
        isCrit,
        isWeakSpot: isCrit,
        slowPercent: slowPercent > 0 ? slowPercent : undefined,
        slowDuration: slowDuration > 0 ? slowDuration : undefined,
      });
      this.effects.push({
        id: this.nextId++,
        type: 'bullet_crosshair_impact',
        x: payload.aimX,
        y: payload.aimY,
        direction: payload.direction,
        age: 0,
        lifetime: 0.2,
      });
      if (isCrit) {
        this.effects.push({
          id: this.nextId++,
          type: 'weak_spot_crit',
          x: target.x,
          y: cap.centerY,
          direction: payload.direction,
          age: 0,
          lifetime: 0.36,
        });
      }
    }
  }

  private resolveChainHit(
    payload: {
      attackerId: string;
      projectileType: ProjectileKind;
      x: number;
      y: number;
      direction: FacingDirection;
      aimX: number;
      aimY: number;
      damage: number;
      chainCount?: number;
    },
    stat: ProjectileStatEntry,
    damageType: DamageType,
    critChancePercent: number,
    critDamagePercent: number
  ): void {
    const aliveTargets = this.targets.filter((t) => t.alive && !t.stealthed);
    const maxTargets = Math.max(1, payload.chainCount ?? stat.pierce ?? 5);
    const bounceRange = Math.max(140, stat.hitRadius);
    const chainPoints: Array<{ x: number; y: number }> = [{ x: payload.x, y: payload.y }];

    if (aliveTargets.length === 0) {
      chainPoints.push({ x: payload.aimX, y: payload.aimY });
      this.effects.push({
        id: this.nextId++,
        type: 'mage_lightning_chain',
        x: payload.x,
        y: payload.y,
        direction: payload.direction,
        chainPoints,
        age: 0,
        lifetime: stat.lifetime || 0.65,
      });
      return;
    }

    const hitIds = new Set<number>();
    let firstTarget: TargetSnapshot | null = null;
    let bestFirstDist = Infinity;
    for (const target of aliveTargets) {
      const cap = getTargetCapsule(target);
      const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, payload.aimY));
      const d = Math.hypot(target.x - payload.aimX, clampedY - payload.aimY);
      if (d < bestFirstDist) {
        bestFirstDist = d;
        firstTarget = target;
      }
    }

    const baseDamage = payload.damage || stat.damage;
    let currentTarget = firstTarget;

    while (currentTarget && hitIds.size < maxTargets) {
      hitIds.add(currentTarget.id);
      const cap = getTargetCapsule(currentTarget);
      chainPoints.push({ x: currentTarget.x, y: cap.centerY });

      const { finalDamage, isCrit } = this.rollCritDamage(baseDamage, {
        critChancePercent,
        critDamagePercent,
      });
      const adjustedDamage = computeArmorDamage(finalDamage, damageType, currentTarget.armorType);
      this.bus.emit('combat:projectile_hit', {
        targetId: currentTarget.id,
        attackerId: payload.attackerId,
        damage: adjustedDamage,
        damageType,
        damageMultiplier: getArmorDamageMultiplier(damageType, currentTarget.armorType),
        projectileType: payload.projectileType,
        x: currentTarget.x,
        y: cap.centerY,
        isCrit,
        isWeakSpot: isCrit,
      });
      if (isCrit) {
        this.effects.push({
          id: this.nextId++,
          type: 'weak_spot_crit',
          x: currentTarget.x,
          y: cap.centerY,
          direction: payload.direction,
          age: 0,
          lifetime: 0.36,
        });
      }

      if (hitIds.size >= maxTargets) break;

      const curCap = cap;
      let nextTarget: TargetSnapshot | null = null;
      let bestNextDist = bounceRange;
      for (const candidate of aliveTargets) {
        if (hitIds.has(candidate.id)) continue;
        const candCap = getTargetCapsule(candidate);
        const dist = Math.hypot(candidate.x - currentTarget.x, candCap.centerY - curCap.centerY);
        if (dist <= bestNextDist) {
          bestNextDist = dist;
          nextTarget = candidate;
        }
      }
      currentTarget = nextTarget;
    }

    this.effects.push({
      id: this.nextId++,
      type: 'mage_lightning_chain',
      x: payload.x,
      y: payload.y,
      direction: payload.direction,
      chainPoints,
      age: 0,
      lifetime: stat.lifetime || 0.65,
    });
  }

  private resolveAoeBurstHit(
    payload: {
      attackerId: string;
      projectileType: ProjectileKind;
      direction: FacingDirection;
      aimX: number;
      aimY: number;
      damage: number;
      freezeDuration?: number;
    },
    stat: ProjectileStatEntry,
    damageType: DamageType,
    critChancePercent: number,
    critDamagePercent: number
  ): void {
    const radius = Math.max(40, stat.hitRadius);
    const isFreeze = payload.projectileType === 'mage_frozen';
    const freezeDuration = isFreeze ? Math.max(0.5, payload.freezeDuration ?? 2.0) : 0;
    const targetY = isFreeze ? clampGroundY(payload.aimY) : payload.aimY;

    this.effects.push({
      id: this.nextId++,
      type: isFreeze ? 'mage_frozen_impact' : 'mage_lightning_strike_impact',
      x: payload.aimX,
      y: targetY,
      direction: payload.direction,
      radius,
      age: 0,
      lifetime: isFreeze ? 0.95 : 0.85,
    });

    const baseDamage = payload.damage || stat.damage;
    for (const target of this.targets) {
      if (!target.alive) continue;
      if (isFreeze && isAirborneTarget(target)) continue;
      const cap = getTargetCapsule(target);
      const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, targetY));
      const dist = Math.hypot(target.x - payload.aimX, clampedY - targetY);
      if (dist <= radius + target.radius) {
        const { finalDamage, isCrit } = this.rollCritDamage(baseDamage, {
          critChancePercent,
          critDamagePercent,
        });
        const adjustedDamage = computeArmorDamage(finalDamage, damageType, target.armorType);
        this.bus.emit('combat:projectile_hit', {
          targetId: target.id,
          attackerId: payload.attackerId,
          damage: adjustedDamage,
          damageType,
          damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
          projectileType: payload.projectileType,
          x: target.x,
          y: cap.centerY,
          isCrit,
          isWeakSpot: isCrit,
          freezeDuration: freezeDuration > 0 ? freezeDuration : undefined,
        });
        if (isCrit) {
          this.effects.push({
            id: this.nextId++,
            type: 'weak_spot_crit',
            x: target.x,
            y: cap.centerY,
            direction: payload.direction,
            age: 0,
            lifetime: 0.36,
          });
        }
      }
    }
  }

  private detonateArea(
    proj: ActiveProjectile,
    centerX: number,
    centerY: number,
    effectType: 'fire_explosion' | 'bazooka_explosion' | 'grenade_explosion' | 'mage_bolt_splash',
    splashMultiplier: number,
    skipTargetId?: number
  ): void {
    this.effects.push({
      id: this.nextId++,
      type: effectType,
      x: centerX,
      y: centerY,
      direction: proj.direction,
      radius: proj.splashRadius,
      age: 0,
      lifetime: effectType === 'mage_bolt_splash' ? 0.34 : 0.58,
    });
    if (effectType !== 'mage_bolt_splash') {
      this.bus.emit('combat:explosion', {
        kind:
          effectType === 'bazooka_explosion'
            ? 'bazooka'
            : effectType === 'grenade_explosion'
            ? 'grenade'
            : 'fire',
        x: centerX,
        y: centerY,
      });
    }
    for (const splashTarget of this.targets) {
      if (!splashTarget.alive || splashTarget.id === skipTargetId) continue;
      const splashCap = getTargetCapsule(splashTarget);
      const clampedY = Math.max(splashCap.topY, Math.min(splashCap.bottomY, centerY));
      if (Math.hypot(splashTarget.x - centerX, clampedY - centerY) <= proj.splashRadius) {
        const baseSplash = Math.max(1, Math.round(proj.damage * splashMultiplier));
        const { finalDamage, isCrit } = this.rollCritDamage(baseSplash, proj);
        const adjustedDamage = computeArmorDamage(
          finalDamage,
          proj.damageType,
          splashTarget.armorType
        );
        this.bus.emit('combat:projectile_hit', {
          targetId: splashTarget.id,
          attackerId: proj.attackerId,
          damage: adjustedDamage,
          damageType: proj.damageType,
          damageMultiplier: getArmorDamageMultiplier(proj.damageType, splashTarget.armorType),
          projectileType: proj.type,
          x: splashTarget.x,
          y: splashCap.centerY,
          isCrit,
          isWeakSpot: isCrit,
        });
      }
    }
  }

  private rollCritDamage(
    baseDamage: number,
    proj: Pick<ActiveProjectile, 'critChancePercent' | 'critDamagePercent'>
  ): { finalDamage: number; isCrit: boolean } {
    const isCrit =
      proj.critChancePercent > 0 && Math.random() * 100 < proj.critChancePercent;
    const finalDamage = isCrit
      ? Math.max(1, Math.round((baseDamage * proj.critDamagePercent) / 100))
      : baseDamage;
    return { finalDamage, isCrit };
  }

  update(dt: number): void {
    if (this.paused) return;

    const survivingProjectiles: ActiveProjectile[] = [];

    for (const proj of this.projectiles) {
      const prevX = proj.x;
      const prevY = proj.y;
      proj.age += dt;

      if (proj.kind === 'grenade') {
        if (!proj.landed) {
          const t = Math.min(1, proj.age / proj.flightDuration);
          proj.x = proj.startX + (proj.targetX - proj.startX) * t;
          const linY = proj.startY + (proj.targetY - proj.startY) * t;
          proj.y = linY - 4 * 62 * t * (1 - t);
          if (t >= 1) {
            proj.landed = true;
            proj.x = proj.targetX;
            proj.y = proj.targetY;
          }
        } else {
          proj.fuseTimer -= dt;
          if (proj.fuseTimer <= 0) {
            this.detonateArea(proj, proj.x, proj.y, 'grenade_explosion', 1.0);
            proj.pierceLeft = 0;
          }
        }
        if (proj.pierceLeft > 0) {
          survivingProjectiles.push(proj);
        }
        continue;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.kind === 'linear' || proj.kind === 'flame') {
        const dynamicHitRadius =
          proj.kind === 'flame' ? proj.hitRadius * (0.65 + (proj.age / proj.lifetime) * 0.85) : proj.hitRadius;

        for (const target of this.targets) {
          if (!target.alive || proj.hitTargetIds.has(target.id)) continue;
          if (
            proj.type === 'pala_earth_wave' &&
            (isAirborneTarget(target) || Math.abs(target.y - proj.groundY) > 54)
          ) {
            continue;
          }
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
          if (dist <= dynamicHitRadius + target.radius) {
            proj.hitTargetIds.add(target.id);
            proj.pierceLeft--;

            const { finalDamage, isCrit } = this.rollCritDamage(proj.damage, proj);
            const adjustedDamage = computeArmorDamage(
              finalDamage,
              proj.damageType,
              target.armorType
            );

            this.bus.emit('combat:projectile_hit', {
              targetId: target.id,
              attackerId: proj.attackerId,
              damage: adjustedDamage,
              damageType: proj.damageType,
              damageMultiplier: getArmorDamageMultiplier(proj.damageType, target.armorType),
              projectileType: proj.type,
              x: target.x,
              y: cap.centerY,
              isCrit,
              isWeakSpot: isCrit,
              knockbackX: proj.knockbackX > 0 ? proj.knockbackX : undefined,
              dotDps: proj.dotDps > 0 ? proj.dotDps : undefined,
              dotDuration: proj.dotDuration > 0 ? proj.dotDuration : undefined,
              slowPercent: proj.slowPercent > 0 ? proj.slowPercent : undefined,
              slowDuration: proj.slowDuration > 0 ? proj.slowDuration : undefined,
            });

            if (proj.type === 'gun_pierce_small') {
              this.effects.push({
                id: this.nextId++,
                type: 'pierce_hit_spark',
                x: target.x,
                y: cap.centerY,
                direction: proj.direction,
                age: 0,
                lifetime: 0.25,
              });
            }

            if (isCrit) {
              this.effects.push({
                id: this.nextId++,
                type: 'weak_spot_crit',
                x: target.x,
                y: cap.centerY,
                direction: proj.direction,
                age: 0,
                lifetime: 0.36,
              });
            }

            if (proj.type === 'fire_phoenix') {
              this.detonateArea(proj, target.x, cap.centerY, 'fire_explosion', 0.65, target.id);
            } else if (proj.type === 'bazooka_rocket') {
              this.detonateArea(proj, target.x, cap.centerY, 'bazooka_explosion', 0.75, target.id);
            } else if (proj.type === 'mage_bolt') {
              this.detonateArea(proj, target.x, cap.centerY, 'mage_bolt_splash', 0.7, target.id);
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
              const { finalDamage, isCrit } = this.rollCritDamage(proj.damage, proj);
              const adjustedDamage = computeArmorDamage(
                finalDamage,
                proj.damageType,
                target.armorType
              );
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                attackerId: proj.attackerId,
                damage: adjustedDamage,
                damageType: proj.damageType,
                damageMultiplier: getArmorDamageMultiplier(proj.damageType, target.armorType),
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
                isCrit,
                isWeakSpot: isCrit,
              });
              if (isCrit) {
                this.effects.push({
                  id: this.nextId++,
                  type: 'weak_spot_crit',
                  x: target.x,
                  y: cap.centerY,
                  direction: proj.direction,
                  age: 0,
                  lifetime: 0.36,
                });
              }
            }
          }
          proj.pierceLeft = 0;
        }
      } else if (proj.kind === 'beam') {
        const tickInterval = 0.22;
        const expectedTicks = Math.floor(proj.age / tickInterval) + 1;
        if (expectedTicks > proj.beamTicks) {
          proj.beamTicks = expectedTicks;
          const beamLength = proj.maxRange > 0 ? proj.maxRange : 1550;
          const beamEndX = proj.x + Math.cos(proj.angle) * beamLength;
          const beamEndY = proj.y + Math.sin(proj.angle) * beamLength;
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
              const baseTick = Math.round(proj.damage / 3);
              const { finalDamage, isCrit } = this.rollCritDamage(baseTick, proj);
              const adjustedDamage = computeArmorDamage(
                finalDamage,
                proj.damageType,
                target.armorType
              );
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                attackerId: proj.attackerId,
                damage: adjustedDamage,
                damageType: proj.damageType,
                damageMultiplier: getArmorDamageMultiplier(proj.damageType, target.armorType),
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
                isCrit,
                isWeakSpot: isCrit,
              });
            }
          }
        }
      } else if (proj.kind === 'aoe_burst' && proj.type === 'mage_lightning_strike') {
        const waveInterval = Math.min(0.24, Math.max(0.12, (proj.lifetime - 0.15) / 4));
        const expectedWaves = Math.min(5, Math.floor(proj.age / waveInterval) + 1);
        const waveOffsets = [0, -75, 75, -40, 40];
        while (proj.beamTicks < expectedWaves) {
          const waveIdx = proj.beamTicks;
          const offset = waveOffsets[waveIdx] ?? 0;
          proj.beamTicks++;
          const waveX = Math.max(60, Math.min(this.stageWidth - 60, proj.targetX + offset));
          const waveY = clampGroundY(proj.targetY);
          const radius = Math.max(40, proj.hitRadius);
          this.effects.push({
            id: this.nextId++,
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
          for (const target of this.targets) {
            if (!target.alive) continue;
            if (Math.abs(target.x - waveX) <= radius + target.radius) {
              const cap = getTargetCapsule(target);
              const { finalDamage, isCrit } = this.rollCritDamage(waveDamage, proj);
              const adjustedDamage = computeArmorDamage(
                finalDamage,
                proj.damageType,
                target.armorType
              );
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                attackerId: proj.attackerId,
                damage: adjustedDamage,
                damageType: proj.damageType,
                damageMultiplier: getArmorDamageMultiplier(proj.damageType, target.armorType),
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
                isCrit,
                isWeakSpot: isCrit,
              });
              if (isCrit) {
                this.effects.push({
                  id: this.nextId++,
                  type: 'weak_spot_crit',
                  x: target.x,
                  y: cap.centerY,
                  direction: proj.direction,
                  age: 0,
                  lifetime: 0.36,
                });
              }
            }
          }
        }
      } else if (proj.kind === 'ground_zone') {
        const tickInterval = 0.5;
        const expectedTicks = Math.floor(proj.age / tickInterval) + 1;
        if (expectedTicks > proj.beamTicks) {
          proj.beamTicks = expectedTicks;
          const isInitial = expectedTicks === 1;
          const tickDamage = isInitial
            ? proj.damage
            : Math.max(1, Math.round(proj.dotDps * tickInterval));
          for (const target of this.targets) {
            if (!target.alive || isAirborneTarget(target)) continue;
            const cap = getTargetCapsule(target);
            const clampedY = Math.max(cap.topY, Math.min(cap.bottomY, proj.targetY));
            const dist = Math.hypot(target.x - proj.targetX, clampedY - proj.targetY);
            if (dist <= proj.hitRadius + target.radius) {
              const { finalDamage, isCrit } = this.rollCritDamage(tickDamage, proj);
              const adjustedDamage = computeArmorDamage(
                finalDamage,
                proj.damageType,
                target.armorType
              );
              this.bus.emit('combat:projectile_hit', {
                targetId: target.id,
                attackerId: proj.attackerId,
                damage: adjustedDamage,
                damageType: proj.damageType,
                damageMultiplier: getArmorDamageMultiplier(proj.damageType, target.armorType),
                projectileType: proj.type,
                x: target.x,
                y: cap.centerY,
                isCrit,
                isWeakSpot: isCrit,
                dotDps: proj.dotDps > 0 ? proj.dotDps : undefined,
                dotDuration: proj.dotDps > 0 ? 1.0 : undefined,
              });
            }
          }
        }
      }

      const outOfBounds =
        proj.x < -180 || proj.x > this.stageWidth + 180 || proj.y < -360 || proj.y > 760;
      const exceededRange =
        proj.maxRange > 0 &&
        proj.kind !== 'beam' &&
        proj.kind !== 'ground_zone' &&
        proj.kind !== 'aoe_burst' &&
        Math.hypot(proj.x - proj.startX, proj.y - proj.startY) >= proj.maxRange;
      if (
        proj.age < proj.lifetime &&
        !exceededRange &&
        !outOfBounds &&
        (proj.kind === 'beam' ||
          proj.kind === 'ground_zone' ||
          proj.kind === 'aoe_burst' ||
          proj.pierceLeft > 0)
      ) {
        survivingProjectiles.push(proj);
      }
    }

    const survivingEnemyProj: EnemyProjectile[] = [];
    for (const ep of this.enemyProjectiles) {
      ep.age += dt;
      const t = Math.min(1, ep.age / ep.duration);
      ep.x = ep.startX + (ep.targetX - ep.startX) * t;
      const linearY = ep.startY + (ep.targetY - ep.startY) * t;
      const arcPeak = ep.kind === 'pellet' ? 14 : ep.kind === 'fireball' ? 18 : 58;
      const arcOffset = 4 * arcPeak * t * (1 - t);
      ep.y = linearY - arcOffset;
      ep.rotation += dt * (ep.kind === 'pellet' ? 14 : ep.kind === 'fireball' ? 0 : 9);

      if (t >= 1) {
        if (ep.kind === 'bomb') {
          this.effects.push({
            id: this.nextId++,
            type: 'enemy_bomb_explosion',
            x: ep.targetX,
            y: ep.targetY,
            direction: 1,
            age: 0,
            lifetime: 0.42,
          });
          this.bus.emit('combat:explosion', {
            kind: 'grenade',
            x: ep.targetX,
            y: ep.targetY,
          });
        } else if (ep.kind === 'fireball') {
          this.effects.push({
            id: this.nextId++,
            type: 'enemy_fireball_impact',
            x: ep.targetX,
            y: ep.targetY,
            direction: 1,
            age: 0,
            lifetime: 0.34,
          });
        }
        this.bus.emit('level:target_attacked_player', {
          damage: ep.damage,
          damageType: ep.damageType,
          isFlying: false,
          attackerY: ep.laneY,
          attackerX: ep.targetX,
          targetHeroId: ep.targetHeroId,
          hitsWall: ep.hitsWall,
        });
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
