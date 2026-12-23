import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import { breakdownCurrency, generateMapPlan } from './map_progression';
import type { EventBus } from '../../shared/event_bus';
import type { SavedStageState } from '../../shared/save_types';
import type { EnemyKind, ProjectileKind, TargetSnapshot } from '../../shared/types';
import { bindDefenseStageEvents } from './stage_economy_events';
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
    this.unsubscribers = bindDefenseStageEvents(this.bus, {
      setEnemyCount: (n) => { this.activeEnemyCount = n; },
      setBossCount: (n) => { this.activeBossCount = n; },
      startMap: (mapNumber) => this.startMap(mapNumber),
      setCoinMultiplier: (n) => { this.coinMultiplier = n; },
      getCoinMultiplier: () => this.coinMultiplier,
      addCopper: (delta) => {
        this.totalCopper = Math.max(0, this.totalCopper + delta);
        return this.totalCopper;
      },
      onEnemyDefeated: () => { this.state.mapDefeatedCount++; },
      setPaused: (paused) => { this.paused = paused; },
      spawnTextPopup: (x, y, text, color, isCrit, lifetime) =>
        this.spawnTextPopup(x, y, text, color, isCrit, lifetime),
      spawnDamagePopup: (damage, projType, x, y, isWeakSpot) =>
        this.spawnDamagePopup(damage, projType, x, y, isWeakSpot),
      emitStageProgress: () => this.emitStageProgress(),
    });
  }

  private emitSpawn(kind: EnemyKind, x: number, y: number): void {
    if (kind === 'slime_boss' || kind === 'ghost_blade' || kind === 'king_boss') this.bus.emit('level:spawn_boss', { kind, x, y });
    else this.bus.emit('level:spawn_enemy', { kind, x, y });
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
    this.state.awaitingCastleContinue = false;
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

  exportSaveData(): SavedStageState {
    return { mapNumber: this.state.currentMapPlan.mapNumber, totalCopper: this.totalCopper, coinMultiplier: this.coinMultiplier };
  }

  restoreSaveData(data: SavedStageState): void {
    this.totalCopper = Math.max(0, Math.round(data.totalCopper));
    this.coinMultiplier = Math.max(1, data.coinMultiplier || 1);
    this.bus.emit('economy:currency_updated', breakdownCurrency(this.totalCopper));
    this.startMap(Math.max(1, Math.round(data.mapNumber)));
  }

  private spawnTextPopup(x: number, y: number, text: string, color: string, isCrit = false, lifetime = 0.9): void {
    this.popups.push(createTextPopup(this.nextPopupId++, x, y, text, color, isCrit, lifetime));
  }

  private spawnDamagePopup(damage: number, projectileType: ProjectileKind, x: number, y: number, isWeakSpot = false): void {
    this.popups.push(createDamagePopup(this.nextPopupId++, damage, projectileType, x, y, isWeakSpot));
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
        this.spawnTextPopup(levelStats.width * 0.42, levelStats.laneTopY - yOffset, text, color, true, lifetime),
      startNextMap: (nextMap) => this.startMap(nextMap),
      emitProgress: () => this.emitStageProgress(),
    });
    this.popups = advancePopups(this.popups, dt);
  }
}
