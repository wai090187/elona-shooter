import {
  syncEnemyActorRuntimeStats,
  toTargetSnapshot,
  type EnemyActor,
} from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { ProjectileKind, RegularEnemyKind, TargetSnapshot } from '../../shared/types';
import type { GroundBlocker } from '../squad/squad_manager';
import { applyHitToEnemyActor } from './enemy_combat_bridge';
import { createRegularEnemyActor } from './enemy_spawner';
import { tickEnemyActor } from './enemy_tick_callbacks';

export class EnemyManager {
  private readonly bus: EventBus;
  private readonly stopX: number;
  private enemies: EnemyActor[] = [];
  private nextId = 1;
  private totalDefeated = 0;
  private currentMapNumber = 1;
  private threatRank = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stopX: number, _playerTargetX: number, _playerTargetY: number) {
    this.bus = bus;
    this.stopX = stopX;

    this.unsubscribers.push(
      this.bus.on('level:spawn_enemy', ({ kind, x, y }) => this.spawnEnemy(kind, x, y)),
      this.bus.on('level:set_map', ({ mapNumber }) => { this.currentMapNumber = Math.max(1, Math.round(mapNumber)); }),
      this.bus.on('level:phase_started', ({ mapNumber }) => { this.currentMapNumber = Math.max(1, Math.round(mapNumber)); }),
      this.bus.on('level:reset_enemies', () => this.reset()),
      this.bus.on('squad:updated', ({ teamPassives }) => { this.threatRank = teamPassives.threat ?? 0; }),
      this.bus.on('combat:projectile_hit', (hit) => this.handleHit(hit)),
      this.bus.on('combat:wall_reflect_hit', ({ targetId, damage }) => this.handleReflectHit(targetId, damage)),
      this.bus.on('input:toggle_pause', ({ paused }) => { this.paused = paused; }),
      this.bus.on('settings:updated', () => {
        for (const enemy of this.enemies) syncEnemyActorRuntimeStats(enemy, this.currentMapNumber);
        this.emitTargets();
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getEnemies(): TargetSnapshot[] {
    return this.enemies.map(toTargetSnapshot);
  }

  reset(): void {
    this.enemies = [];
    this.totalDefeated = 0;
    this.emitTargets();
  }

  private spawnEnemy(kind: RegularEnemyKind, x: number, y: number): void {
    const enemy = createRegularEnemyActor(this.nextId++, kind, x, y);
    syncEnemyActorRuntimeStats(enemy, this.currentMapNumber);
    this.enemies.push(enemy);
  }

  private recordDefeated(actor: EnemyActor, score: number, killerId?: string): void {
    this.totalDefeated++;
    this.bus.emit('level:target_defeated', {
      id: actor.id,
      kind: actor.kind,
      score,
      killerId,
      x: actor.x,
      y: actor.y,
      totalDefeated: this.totalDefeated,
    });
  }

  private handleReflectHit(targetId: number, damage: number): void {
    const enemy = this.enemies.find((e) => e.id === targetId && e.alive);
    if (!enemy) return;
    const died = enemy.takeHit(damage);
    this.bus.emit('combat:wall_reflected', { x: enemy.x, y: enemy.y - enemy.hoverHeight - 28, damage });
    if (died) this.recordDefeated(enemy, enemy.score);
  }

  private handleHit(hit: {
    targetId: number;
    damage: number;
    attackerId?: string;
    projectileType?: ProjectileKind;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    stunDuration?: number;
  }): void {
    const enemy = this.enemies.find((e) => e.id === hit.targetId && e.alive);
    if (enemy && applyHitToEnemyActor(enemy, hit)) this.recordDefeated(enemy, enemy.score, hit.attackerId);
  }

  update(
    dt: number,
    groundBlockers: ReadonlyArray<GroundBlocker> = [],
    towerBlocker: { heroId: string; x: number; y: number } | null = null
  ): void {
    if (this.paused) return;
    const threatStep = Math.max(0, runtimeConfig.passives.team.threat?.stepPercent ?? 5);
    const speedMultiplier = Math.max(0.1, 1 - Math.min(90, this.threatRank * threatStep) / 100);
    for (const enemy of this.enemies) {
      tickEnemyActor({
        bus: this.bus,
        enemy,
        dt,
        stopX: this.stopX,
        groundBlockers,
        towerBlocker,
        speedMultiplier,
        onDefeated: (actor, score, killerId) => this.recordDefeated(actor, score, killerId),
      });
    }
    this.enemies = this.enemies.filter((e) => !e.finished);
    this.emitTargets();
  }

  private emitTargets(): void {
    this.bus.emit('level:targets_updated', {
      targets: this.getEnemies(),
    });
  }
}
