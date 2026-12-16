import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import {
  breakdownCurrency,
  computeDropCopper,
  formatCurrencyDrop,
  generateMapPlan,
} from './map_progression';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EnemyKind, ProjectileKind, TargetSnapshot } from '../../shared/types';
import {
  advancePopups,
  createDamagePopup,
  createTextPopup,
  type DamagePopup,
} from './stage_popups';
import {
  buildStageProgressPayload,
  createInitialStageState,
  loadStagePhase,
  stepStageProgression,
  type StageProgressionState,
} from './stage_phase_runner';

export type { DamagePopup };

export class DefenseStage {
  private readonly bus: EventBus;
  private popups: DamagePopup[] = [];
  private activeEnemyCount = 0;
  private activeBossCount = 0;
  private nextPopupId = 1;
  private paused = false;
  private state: StageProgressionState = createInitialStageState();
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
        this.state.mapDefeatedCount++;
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
    this.state.currentMapPlan = generateMapPlan(mapNumber);
    this.state.phaseIndex = 0;
    this.state.mapDefeatedCount = 0;
    this.state.breakRemaining = 0;
    this.state.completedAllMaps = false;
    loadStagePhase(this.state);
    this.bus.emit('level:phase_started', {
      mapNumber: this.state.currentMapPlan.mapNumber,
      phaseIndex: this.state.phaseIndex + 1,
    });
    this.spawnTextPopup(
      levelStats.width * 0.42,
      levelStats.laneTopY - 46,
      this.state.currentMapPlan.bossKind
        ? `MAP ${this.state.currentMapPlan.mapNumber} · BOSS STAGE`
        : `MAP ${this.state.currentMapPlan.mapNumber}`,
      this.state.currentMapPlan.bossKind ? '#f87171' : '#38bdf8',
      true,
      1.35
    );
    this.emitStageProgress();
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

  private spawnTextPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit = false,
    lifetime = 0.9
  ): void {
    this.popups.push(createTextPopup(this.nextPopupId++, x, y, text, color, isCrit, lifetime));
  }

  private spawnDamagePopup(
    damage: number,
    projectileType: ProjectileKind,
    x: number,
    y: number,
    isWeakSpot = false
  ): void {
    this.popups.push(
      createDamagePopup(this.nextPopupId++, damage, projectileType, x, y, isWeakSpot)
    );
  }

  private emitStageProgress(): void {
    const totalAlive = this.activeEnemyCount + this.activeBossCount;
    this.bus.emit('level:stage_progress', buildStageProgressPayload(this.state, totalAlive));
  }

  update(dt: number, _targets?: readonly TargetSnapshot[]): void {
    if (this.paused) return;

    const totalActive = this.activeEnemyCount + this.activeBossCount;
    stepStageProgression(this.state, dt, totalActive, {
      bus: this.bus,
      emitSpawn: (kind, x, y) => this.emitSpawn(kind, x, y),
      spawnBanner: (text, color, lifetime, yOffset = 46) =>
        this.spawnTextPopup(
          levelStats.width * 0.42,
          levelStats.laneTopY - yOffset,
          text,
          color,
          true,
          lifetime
        ),
      startNextMap: (nextMap) => this.startMap(nextMap),
      emitProgress: () => this.emitStageProgress(),
    });

    this.popups = advancePopups(this.popups, dt);
  }
}
