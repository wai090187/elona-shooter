import {
  syncEnemyActorRuntimeStats,
  toTargetSnapshot,
  type EnemyActor,
} from '../../shared/actor_factory';
import { computeArmorDamage } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { RegularEnemyKind, TargetSnapshot } from '../../shared/types';
import levelStats from '../levels/stats.json';
import type { GroundBlocker } from '../squad/squad_manager';
import { createBird } from './bird/bird';
import { createGoblin } from './goblin/goblin';
import { createMonkeyThrower } from './monkey_thrower/monkey_thrower';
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
      this.bus.on('combat:projectile_hit', ({ targetId, damage, attackerId, knockbackX, dotDps, dotDuration, slowPercent, slowDuration }) =>
        this.applyHit(targetId, damage, attackerId, knockbackX, dotDps, dotDuration, slowPercent, slowDuration)
      ),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      }),
      this.bus.on('settings:updated', () => {
        for (const enemy of this.enemies) {
          syncEnemyActorRuntimeStats(enemy);
        }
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
    dotDuration?: number,
    slowPercent?: number,
    slowDuration?: number
  ): void {
    const enemy = this.enemies.find((e) => e.id === targetId && e.alive);
    if (!enemy) return;

    if (knockbackX && knockbackX > 0) {
      enemy.applyKnockback(knockbackX);
    }
    if (dotDps && dotDuration) {
      enemy.applyBurn(dotDps, dotDuration, attackerId);
    }
    if (slowPercent && slowDuration) {
      enemy.applySlow(slowPercent, slowDuration);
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

  update(
    dt: number,
    groundBlockers: ReadonlyArray<GroundBlocker> = [],
    towerBlocker: { heroId: string; x: number; y: number } | null = null
  ): void {
    if (this.paused) return;

    for (const enemy of this.enemies) {
      let effectiveStopX = this.stopX;
      let blockedByHeroId: string | undefined;
      let hitsWall = true;

      if (enemy.hoverHeight <= 20 && enemy.kind !== 'bird') {
        for (const blocker of groundBlockers) {
          if (
            blocker.x < this.stopX + 18 &&
            Math.abs(blocker.y - enemy.y) <= blocker.hitRangeY &&
            enemy.x <= blocker.x + 56
          ) {
            const candidateStopX = Math.max(40, blocker.x - 46);
            if (candidateStopX < effectiveStopX) {
              effectiveStopX = candidateStopX;
              blockedByHeroId = blocker.heroId;
              hitsWall = false;
            }
          }
        }
      } else if (towerBlocker) {
        effectiveStopX = Math.min(this.stopX, towerBlocker.x - 52);
        blockedByHeroId = towerBlocker.heroId;
        hitsWall = false;
      }

      enemy.update(
        dt,
        effectiveStopX,
        (damage, actor) => {
          this.bus.emit('level:target_attacked_player', {
            damage,
            damageType: actor.damageType,
            isFlying: actor.hoverHeight > 20 || actor.kind === 'bird',
            attackerY: actor.y,
            attackerX: actor.x,
            targetHeroId: blockedByHeroId,
            hitsWall,
          });
        },
        (actor) => {
          let stoneTargetX = levelStats.barricadeX - 8;
          let stoneTargetY = actor.y - 24;
          let stoneTargetHeroId: string | undefined;
          let stoneHitsWall = true;

          let bestX = Infinity;
          for (const blocker of groundBlockers) {
            if (
              blocker.x < this.stopX + 18 &&
              Math.abs(blocker.y - actor.y) <= blocker.hitRangeY &&
              blocker.x < bestX
            ) {
              bestX = blocker.x;
              stoneTargetX = blocker.x;
              stoneTargetY = blocker.y - 24;
              stoneTargetHeroId = blocker.heroId;
              stoneHitsWall = false;
            }
          }

          this.bus.emit('enemy:projectile_spawned', {
            kind: 'stone',
            x: actor.x + 20,
            y: actor.y - 36,
            targetX: stoneTargetX,
            targetY: stoneTargetY,
            laneY: actor.y,
            targetHeroId: stoneTargetHeroId,
            hitsWall: stoneHitsWall,
            damage: actor.damage,
            damageType: actor.damageType,
            speed: runtimeConfig.monsters.monkey_thrower.stoneSpeed ?? 430,
          });
        },
        (actor, tickDamage, killerId) => {
          const adjustedBurn = computeArmorDamage(tickDamage, 'magic', actor.armorType);
          const died = actor.takeHit(adjustedBurn);
          this.bus.emit('combat:dot_tick', {
            x: actor.x,
            y: actor.y - actor.hoverHeight - 28,
            damage: adjustedBurn,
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
