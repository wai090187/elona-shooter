import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import {
  breakdownCurrency,
  computeDropCopper,
  formatCurrencyDrop,
  generateMapPlan,
  rollPhaseSpawnQueue,
  TOTAL_MAPS,
  type MapPlan,
} from './map_progression';
import type { EventBus } from '../../shared/event_bus';
import type { EnemyKind, ProjectileKind, TargetSnapshot } from '../../shared/types';

export interface DamagePopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  isCrit?: boolean;
  age: number;
  lifetime: number;
}

export class DefenseStage {
  private readonly bus: EventBus;
  private popups: DamagePopup[] = [];
  private activeEnemyCount = 0;
  private activeBossCount = 0;
  private nextPopupId = 1;
  private spawnTimer = 0.5;
  private paused = false;

  private currentMapPlan: MapPlan = generateMapPlan(1);
  private phaseIndex = 0;
  private currentPhaseQueue: EnemyKind[] = [];
  private currentPhaseTotal = 0;
  private mapDefeatedCount = 0;
  private breakRemaining = 0;
  private breakEmitThrottle = 0;
  private completedAllMaps = false;
  private totalCopper: number = squadStats.startingCopper;
  private coinMultiplier = 1;

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bus = bus;

    this.unsubscribers.push(
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.activeEnemyCount = targets.filter((t) => t.alive).length;
      }),
      this.bus.on('level:bosses_updated', ({ targets }) => {
        this.activeBossCount = targets.filter((t) => t.alive).length;
      }),
      this.bus.on('level:set_map', ({ mapNumber }) => {
        this.startMap(mapNumber);
      }),
      this.bus.on('squad:updated', ({ coinMultiplier }) => {
        this.coinMultiplier = Math.max(1, coinMultiplier);
      }),
      this.bus.on('economy:add_copper', ({ amount, reason, x, y }) => {
        this.totalCopper = Math.max(0, this.totalCopper + amount);
        this.bus.emit('economy:currency_updated', breakdownCurrency(this.totalCopper));
        if (amount > 0 && reason && typeof x === 'number' && typeof y === 'number') {
          this.spawnTextPopup(x, y, `${reason} +${amount}Đ`, '#38bdf8', false, 0.85);
        }
      }),
      this.bus.on('level:target_defeated', ({ score, x, y }) => {
        this.mapDefeatedCount++;
        if (Math.random() < levelStats.progression.dropChance) {
          const baseCopper = computeDropCopper(score);
          const dropCopper = Math.max(1, Math.ceil(baseCopper * this.coinMultiplier));
          this.totalCopper += dropCopper;
          this.bus.emit('economy:currency_updated', breakdownCurrency(this.totalCopper));
          this.spawnTextPopup(
            x,
            y - 46,
            formatCurrencyDrop(dropCopper),
            '#fbbf24',
            true,
            1.15
          );
        }
        this.emitStageProgress();
      }),
      this.bus.on('player:leveled_up', ({ level }) => {
        this.spawnTextPopup(
          levelStats.playerSpawnX,
          levelStats.playerSpawnY - 96,
          `LEVEL UP! Lv.${level}`,
          '#4ade80',
          true,
          1.35
        );
      }),
      this.bus.on('combat:projectile_hit', ({ damage, projectileType, x, y, isWeakSpot }) => {
        this.spawnDamagePopup(damage, projectileType, x, y, Boolean(isWeakSpot));
      }),
      this.bus.on('combat:dot_tick', ({ x, y, damage }) => {
        this.spawnTextPopup(x, y, `-${damage}`, '#fb923c', false, 0.65);
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      })
    );
  }

  private emitSpawn(kind: EnemyKind, x: number, y: number): void {
    if (kind === 'slime_boss' || kind === 'ghost_blade') {
      this.bus.emit('level:spawn_boss', { kind, x, y });
    } else {
      this.bus.emit('level:spawn_enemy', { kind, x, y });
    }
  }

  seedInitialWave(): void {
    this.startMap(1);
    this.bus.emit('economy:currency_updated', breakdownCurrency(this.totalCopper));
  }

  startMap(mapNumber: number): void {
    this.popups = [];
    this.bus.emit('level:reset_enemies', {});
    this.currentMapPlan = generateMapPlan(mapNumber);
    this.phaseIndex = 0;
    this.mapDefeatedCount = 0;
    this.breakRemaining = 0;
    this.completedAllMaps = false;
    this.loadCurrentPhase();
    this.bus.emit('level:phase_started', {
      mapNumber: this.currentMapPlan.mapNumber,
      phaseIndex: this.phaseIndex + 1,
    });
    this.spawnTextPopup(
      levelStats.width * 0.42,
      levelStats.laneTopY - 46,
      this.currentMapPlan.bossKind
        ? `MAP ${this.currentMapPlan.mapNumber} · BOSS STAGE`
        : `MAP ${this.currentMapPlan.mapNumber}`,
      this.currentMapPlan.bossKind ? '#f87171' : '#38bdf8',
      true,
      1.35
    );
    this.emitStageProgress();
  }

  private loadCurrentPhase(): void {
    const phase = this.currentMapPlan.phases[this.phaseIndex];
    if (!phase) {
      this.currentPhaseQueue = [];
      this.currentPhaseTotal = 0;
      return;
    }
    this.currentPhaseQueue = rollPhaseSpawnQueue(
      phase,
      this.currentMapPlan.unlockedRegularKinds
    );
    this.currentPhaseTotal = this.currentPhaseQueue.length;
    this.spawnTimer = 0.4;
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getPopups(): readonly DamagePopup[] {
    return this.popups;
  }

  resetLane(): void {
    this.totalCopper = squadStats.startingCopper;
    this.coinMultiplier = 1;
    this.bus.emit('economy:currency_updated', breakdownCurrency(this.totalCopper));
    this.startMap(1);
  }

  private skyLaneY(): number {
    return levelStats.laneTopY - 12;
  }

  private groundLaneY(kind: EnemyKind): number {
    const isBoss = kind === 'slime_boss' || kind === 'ghost_blade';
    const topPad = isBoss ? 62 : 42;
    const bottomPad = isBoss ? 26 : 22;
    const minY = levelStats.laneTopY + topPad;
    const maxY = levelStats.laneBottomY - bottomPad;
    return Math.round(minY + Math.random() * (maxY - minY));
  }

  private spawnTextPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit = false,
    lifetime = 0.9
  ): void {
    this.popups.push({
      id: this.nextPopupId++,
      x,
      y,
      text,
      color,
      isCrit,
      age: 0,
      lifetime,
    });
  }

  private spawnDamagePopup(
    damage: number,
    projectileType: ProjectileKind,
    x: number,
    y: number,
    isWeakSpot = false
  ): void {
    const colorMap: Record<ProjectileKind, string> = {
      arrow: '#f8fafc',
      ice_pierce: '#38bdf8',
      ice_rain: '#7dd3fc',
      fire_phoenix: '#fb923c',
      wind_volley: '#4ade80',
      light_beam: '#facc15',
      bullet: '#fef08a',
      gun_pierce_small: '#7dd3fc',
      bazooka_rocket: '#fb923c',
      shotgun_pellet: '#fed7aa',
      flamethrower_flame: '#f97316',
      grenade: '#ef4444',
    };

    this.popups.push({
      id: this.nextPopupId++,
      x: x + (Math.random() * 14 - 7),
      y: y - (isWeakSpot ? 34 : 28),
      text: isWeakSpot ? `x1.5 -${damage}` : `-${damage}`,
      color: isWeakSpot ? '#fde047' : colorMap[projectileType],
      isCrit: isWeakSpot,
      age: 0,
      lifetime: isWeakSpot ? 0.9 : 0.75,
    });
  }

  private emitStageProgress(): void {
    const totalAlive = this.activeEnemyCount + this.activeBossCount;
    const phase = this.currentMapPlan.phases[this.phaseIndex];
    const mapTotal =
      this.currentMapPlan.totalRegularCount + (this.currentMapPlan.bossKind ? 1 : 0);

    this.bus.emit('level:stage_progress', {
      mapNumber: this.currentMapPlan.mapNumber,
      totalMaps: TOTAL_MAPS,
      phaseIndex: this.phaseIndex + 1,
      totalPhases: this.currentMapPlan.phases.length,
      phaseRemaining: this.currentPhaseQueue.length + totalAlive,
      phaseTotal: this.currentPhaseTotal,
      mapRemaining: Math.max(0, mapTotal - this.mapDefeatedCount),
      mapTotal,
      breakRemaining: this.breakRemaining,
      hasBossInPhase: Boolean(phase?.bossKind),
      completedAllMaps: this.completedAllMaps,
    });
  }

  update(dt: number, _targets?: readonly TargetSnapshot[]): void {
    if (this.paused) return;

    const totalActive = this.activeEnemyCount + this.activeBossCount;

    if (!this.completedAllMaps) {
      if (this.breakRemaining > 0) {
        this.breakRemaining = Math.max(0, this.breakRemaining - dt);
        this.breakEmitThrottle -= dt;
        if (this.breakEmitThrottle <= 0 || this.breakRemaining <= 0) {
          this.breakEmitThrottle = 0.25;
          this.emitStageProgress();
        }
        if (this.breakRemaining <= 0) {
          this.phaseIndex++;
          this.loadCurrentPhase();
          this.bus.emit('level:phase_started', {
            mapNumber: this.currentMapPlan.mapNumber,
            phaseIndex: this.phaseIndex + 1,
          });
          const nextPhase = this.currentMapPlan.phases[this.phaseIndex];
          if (nextPhase?.bossKind) {
            this.spawnTextPopup(
              levelStats.width * 0.42,
              levelStats.laneTopY - 46,
              'BOSS PHASE!',
              '#f87171',
              true,
              1.3
            );
          }
          this.emitStageProgress();
        }
      } else if (this.currentPhaseQueue.length > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && totalActive < levelStats.targetDummy.maxActive) {
          const kind = this.currentPhaseQueue.shift()!;
          const spawnY = kind === 'bird' ? this.skyLaneY() : this.groundLaneY(kind);
          this.emitSpawn(kind, levelStats.spawnX, spawnY);
          this.spawnTimer = levelStats.targetDummy.spawnInterval;
          this.emitStageProgress();
        }
      } else if (totalActive === 0) {
        this.bus.emit('level:phase_cleared', {
          mapNumber: this.currentMapPlan.mapNumber,
          phaseIndex: this.phaseIndex + 1,
        });
        if (this.phaseIndex + 1 < this.currentMapPlan.phases.length) {
          this.breakRemaining = levelStats.progression.phaseBreakSeconds;
          this.breakEmitThrottle = 0;
          this.spawnTextPopup(
            levelStats.width * 0.42,
            levelStats.laneTopY - 42,
            `Phase ${this.phaseIndex + 1} Clear · Nghỉ ${levelStats.progression.phaseBreakSeconds}s`,
            '#7dd3fc',
            true,
            1.3
          );
          this.emitStageProgress();
        } else {
          this.bus.emit('level:map_cleared', {
            mapNumber: this.currentMapPlan.mapNumber,
          });
          if (this.currentMapPlan.mapNumber < TOTAL_MAPS) {
            this.startMap(this.currentMapPlan.mapNumber + 1);
          } else {
            this.completedAllMaps = true;
            this.spawnTextPopup(
              levelStats.width * 0.42,
              levelStats.laneTopY - 46,
              'ALL 20 MAPS CLEARED!',
              '#fde047',
              true,
              2.0
            );
            this.emitStageProgress();
          }
        }
      }
    }

    this.popups = this.popups
      .map((p) => ({ ...p, y: p.y - 38 * dt, age: p.age + dt }))
      .filter((p) => p.age < p.lifetime);
  }
}
