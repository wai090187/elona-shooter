import { toTargetSnapshot, type EnemyActor } from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import type { RegularEnemyKind, TargetSnapshot } from '../../shared/types';
import { createBird } from './bird/bird';
import { createGoblin } from './goblin/goblin';
import { createMonkeyThrower } from './monkey_thrower/monkey_thrower';
import monkeyStats from './monkey_thrower/stats.json';
import { createMousePike } from './mouse_pike/mouse_pike';
import { createSlime } from './slime/slime';
import { createWhiteBear } from './white_bear/white_bear';

export class EnemyManager {
  private readonly bus: EventBus;
  private readonly stopX: number;
  private readonly playerTargetX: number;
  private readonly playerTargetY: number;
  private enemies: EnemyActor[] = [];
  private nextId = 1;
  private totalDefeated = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stopX: number, playerTargetX: number, playerTargetY: number) {
    this.bus = bus;
    this.stopX = stopX;
    this.playerTargetX = playerTargetX;
    this.playerTargetY = playerTargetY;

    this.unsubscribers.push(
      this.bus.on('level:spawn_enemy', ({ kind, x, y }) => this.spawnEnemy(kind, x, y)),
      this.bus.on('level:reset_enemies', () => this.reset()),
      this.bus.on('combat:projectile_hit', ({ targetId, damage, attackerId, knockbackX, dotDps, dotDuration }) =>
        this.applyHit(targetId, damage, attackerId, knockbackX, dotDps, dotDuration)
      ),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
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
    const id = this.nextId++;
    let actor: EnemyActor;
    if (kind === 'goblin') actor = createGoblin(id, x, y);
    else if (kind === 'slime') actor = createSlime(id, x, y);
    else if (kind === 'bird') {
      actor = createBird(id, x, y);
      const altOffset = ((id * 23) % 50) - 20;
      actor.hoverHeight = actor.baseHoverHeight + altOffset;
    } else if (kind === 'monkey_thrower') actor = createMonkeyThrower(id, x, y);
    else if (kind === 'white_bear') actor = createWhiteBear(id, x, y);
    else actor = createMousePike(id, x, y);

    this.enemies.push(actor);
  }

  private applyHit(
    targetId: number,
    damage: number,
    attackerId?: string,
    knockbackX?: number,
    dotDps?: number,
    dotDuration?: number
  ): void {
    const enemy = this.enemies.find((e) => e.id === targetId && e.alive);
    if (!enemy) return;

    if (knockbackX && knockbackX > 0) {
      enemy.applyKnockback(knockbackX);
    }
    if (dotDps && dotDuration) {
      enemy.applyBurn(dotDps, dotDuration, attackerId);
    }

    const died = enemy.takeHit(damage);
    if (died) {
      this.totalDefeated++;
      this.bus.emit('level:target_defeated', {
        id: enemy.id,
        kind: enemy.kind,
        score: enemy.score,
        killerId: attackerId,
        x: enemy.x,
        y: enemy.y,
        totalDefeated: this.totalDefeated,
      });
    }
  }

  update(dt: number): void {
    if (this.paused) return;

    for (const enemy of this.enemies) {
      enemy.update(
        dt,
        this.stopX,
        (damage) => {
          this.bus.emit('level:target_attacked_player', { damage });
        },
        (actor) => {
          this.bus.emit('enemy:projectile_spawned', {
            kind: 'stone',
            x: actor.x + 20,
            y: actor.y - 36,
            targetX: this.playerTargetX,
            targetY: this.playerTargetY - 32,
            damage: actor.damage,
            speed: monkeyStats.stoneSpeed ?? 430,
          });
        },
        (actor, tickDamage, killerId) => {
          const died = actor.takeHit(tickDamage);
          this.bus.emit('combat:dot_tick', {
            x: actor.x,
            y: actor.y - actor.hoverHeight - 28,
            damage: tickDamage,
          });
          if (died) {
            this.totalDefeated++;
            this.bus.emit('level:target_defeated', {
              id: actor.id,
              kind: actor.kind,
              score: actor.score,
              killerId,
              x: actor.x,
              y: actor.y,
              totalDefeated: this.totalDefeated,
            });
          }
        }
      );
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
