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
import { runtimeConfig } from '../../shared/runtime_config';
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
        if (score > 0 && Math.random() < runtimeConfig.progression.dropChance) {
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
      this.bus.on('player:leveled_up', ({ level, x, y }) => {
        this.spawnTextPopup(
          x ?? levelStats.playerSpawnX,
          (y ?? levelStats.playerSpawnY) - 96,
          `LEVEL UP! Lv.${level}`,
          '#4ade80',
          true,
          1.35
        );
      }),
      this.bus.on('combat:projectile_hit', ({ damage, projectileType, x, y, isCrit, isWeakSpot }) => {
        this.spawnDamagePopup(damage, projectileType, x, y, Boolean(isCrit || isWeakSpot));
      }),
      this.bus.on('monk:support_cast', ({ skill, targets }) => {
        const color =
          skill === 'monk_shield_single'
            ? '#38bdf8'
            : skill === 'monk_buff_damage'
            ? '#f97316'
            : '#4ade80';
        for (const t of targets) {
          this.spawnTextPopup(t.x, t.y - 72, t.label, color, skill === 'monk_buff_damage', 1.0);
        }
      }),
      this.bus.on('monk:heal_tick', ({ x, y, amount }) => {
        this.spawnTextPopup(x, y - 68, `+${amount} HP`, '#4ade80', false, 0.78);
      }),
      this.bus.on('combat:dot_tick', ({ x, y, damage }) => {
        this.spawnTextPopup(x, y, `-${damage}`, '#fb923c', false, 0.65);
      }),
      this.bus.on('level:castle_damaged', ({ damage, x, y }) => {
        this.spawnTextPopup(x, y, `-${damage} Castle`, '#f43f5e', true, 0.95);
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

  private groundLaneY(_kind: EnemyKind): number {
    const laneRows = [
      squadStats.slots.ground_0.y,
      squadStats.slots.ground_1.y,
      squadStats.slots.ground_2.y,
      squadStats.slots.ground_3.y,
    ];
    return laneRows[Math.floor(Math.random() * laneRows.length)];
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
      sword_slash: '#e2e8f0',
      sword_fire: '#fb923c',
      sword_tornado: '#5eead4',
      sword_lightning: '#fde047',
      sword_wave: '#38bdf8',
      sword_pillar: '#67e8f9',
      monk_heal_single: '#4ade80',
      monk_shield_single: '#38bdf8',
      monk_buff_damage: '#fb923c',
      monk_heal_all: '#4ade80',
      mage_bolt: '#c084fc',
      mage_beam: '#a855f7',
      mage_lightning_chain: '#fde047',
      mage_frozen: '#67e8f9',
      mage_flame: '#fb923c',
      mage_lightning_strike: '#facc15',
      pala_normal: '#fef08a',
      pala_earth_wave: '#d6d3d1',
      pala_shield: '#fde047',
      pala_shield_bash: '#facc15',
      pala_holy_jump: '#fef08a',
      pala_immortal: '#fde047',
    };

    this.popups.push({
      id: this.nextPopupId++,
      x: x + (Math.random() * 14 - 7),
      y: y - (isWeakSpot ? 34 : 28),
      text: `-${damage}`,
      color: isWeakSpot ? '#f97316' : colorMap[projectileType],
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
          const spawnY =
            kind === 'bird' || kind === 'bird_big'
              ? this.skyLaneY()
              : this.groundLaneY(kind);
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
          this.breakRemaining = runtimeConfig.progression.phaseBreakSeconds;
          this.breakEmitThrottle = 0;
          this.spawnTextPopup(
            levelStats.width * 0.42,
            levelStats.laneTopY - 42,
            `Phase ${this.phaseIndex + 1} Clear · Nghỉ ${runtimeConfig.progression.phaseBreakSeconds}s`,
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
