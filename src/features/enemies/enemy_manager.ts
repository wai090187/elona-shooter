import {
  syncEnemyActorRuntimeStats,
  toTargetSnapshot,
  type EnemyActor,
} from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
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
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stopX: number, _playerTargetX: number, _playerTargetY: number) {
    this.bus = bus;
    this.stopX = stopX;

    this.unsubscribers.push(
      this.bus.on('level:spawn_enemy', ({ kind, x, y }) => this.spawnEnemy(kind, x, y)),
      this.bus.on('level:reset_enemies', () => this.reset()),
      this.bus.on('combat:projectile_hit', (hit) => this.handleHit(hit)),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      }),
      this.bus.on('settings:updated', () => {
        for (const enemy of this.enemies) syncEnemyActorRuntimeStats(enemy);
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
    this.enemies.push(createRegularEnemyActor(this.nextId++, kind, x, y));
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
    if (!enemy) return;
    if (applyHitToEnemyActor(enemy, hit)) {
      this.recordDefeated(enemy, enemy.score, hit.attackerId);
    }
  }

  update(
    dt: number,
    groundBlockers: ReadonlyArray<GroundBlocker> = [],
    towerBlocker: { heroId: string; x: number; y: number } | null = null
  ): void {
    if (this.paused) return;

    for (const enemy of this.enemies) {
      tickEnemyActor({
        bus: this.bus,
        enemy,
        dt,
        stopX: this.stopX,
        groundBlockers,
        towerBlocker,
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
