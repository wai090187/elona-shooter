import {
  syncEnemyActorRuntimeStats,
  toTargetSnapshot,
  type EnemyActor,
} from '../../shared/actor_factory';
import { computeArmorDamage } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type {
  EnemyProjectileKind,
  ProjectileKind,
  RegularEnemyKind,
  TargetSnapshot,
} from '../../shared/types';
import levelStats from '../levels/stats.json';
import type { GroundBlocker } from '../squad/squad_manager';
import { createBird } from './bird/bird';
import { createBirdBig } from './bird_big/bird_big';
import { createCatShot } from './cat_shot/cat_shot';
import { createDragonBaby } from './dragon_baby/dragon_baby';
import { createGoblin } from './goblin/goblin';
import { createMonkeyBomb } from './monkey_bomb/monkey_bomb';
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
      this.bus.on(
        'combat:projectile_hit',
        ({
          targetId,
          damage,
          attackerId,
          projectileType,
          knockbackX,
          dotDps,
          dotDuration,
          slowPercent,
          slowDuration,
          freezeDuration,
          stunDuration,
        }) =>
          this.applyHit(
            targetId,
            damage,
            attackerId,
            projectileType,
            knockbackX,
            dotDps,
            dotDuration,
            slowPercent,
            slowDuration,
            freezeDuration,
            stunDuration
          )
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
    } else if (kind === 'bird_big') {
      actor = createBirdBig(id, x, y);
      const altOffset = ((id * 23) % 40) - 18;
      actor.hoverHeight = actor.baseHoverHeight + altOffset;
    } else if (kind === 'monkey_thrower') actor = createMonkeyThrower(id, x, y);
    else if (kind === 'monkey_bomb') actor = createMonkeyBomb(id, x, y);
    else if (kind === 'cat_shot') actor = createCatShot(id, x, y);
    else if (kind === 'dragon_baby') actor = createDragonBaby(id, x, y);
    else if (kind === 'white_bear') actor = createWhiteBear(id, x, y);
    else actor = createMousePike(id, x, y);

    this.enemies.push(actor);
  }

  private applyHit(
    targetId: number,
    damage: number,
    attackerId?: string,
    projectileType?: ProjectileKind,
    knockbackX?: number,
    dotDps?: number,
    dotDuration?: number,
    slowPercent?: number,
    slowDuration?: number,
    freezeDuration?: number,
    stunDuration?: number
  ): void {
    const enemy = this.enemies.find((e) => e.id === targetId && e.alive);
    if (!enemy) return;

    if (knockbackX && knockbackX > 0) {
      enemy.applyKnockback(knockbackX);
    }
    if (dotDps && dotDuration) {
      enemy.applyBurn(dotDps, dotDuration, attackerId, projectileType);
    }
    if (slowPercent && slowDuration) {
      enemy.applySlow(slowPercent, slowDuration);
    }
    if (freezeDuration && freezeDuration > 0) {
      enemy.applyFreeze(freezeDuration);
    }
    if (stunDuration && stunDuration > 0) {
      enemy.applyStun(stunDuration);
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
      const isHighFlyer =
        enemy.hoverHeight >= 60 || enemy.kind === 'bird' || enemy.kind === 'bird_big';

      if (!enemy.suicideBomb) {
        if (!isHighFlyer) {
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
      }

      enemy.update(
        dt,
        effectiveStopX,
        (damage, actor) => {
          this.bus.emit('level:target_attacked_player', {
            damage,
            damageType: actor.damageType,
            isFlying:
              actor.hoverHeight >= 60 || actor.kind === 'bird' || actor.kind === 'bird_big',
            attackerY: actor.y,
            attackerX: actor.x,
            targetHeroId: blockedByHeroId,
            hitsWall,
          });
        },
        (actor) => {
          let projTargetX = levelStats.barricadeX - 8;
          let projTargetY = actor.y - 24;
          let projTargetHeroId: string | undefined;
          let projHitsWall = true;

          let bestX = Infinity;
          for (const blocker of groundBlockers) {
            if (
              blocker.x < this.stopX + 18 &&
              Math.abs(blocker.y - actor.y) <= blocker.hitRangeY &&
              blocker.x < bestX
            ) {
              bestX = blocker.x;
              projTargetX = blocker.x;
              projTargetY = blocker.y - 24;
              projTargetHeroId = blocker.heroId;
              projHitsWall = false;
            }
          }

          const monsterCfg = runtimeConfig.monsters[actor.kind as RegularEnemyKind];
          const projectileKind: EnemyProjectileKind = monsterCfg?.projectileType ?? 'stone';
          const projSpeed = monsterCfg?.stoneSpeed ?? 430;
          const spawnOffsetY = actor.hoverHeight > 0 ? actor.hoverHeight + 16 : 36;

          this.bus.emit('enemy:projectile_spawned', {
            kind: projectileKind,
            x: actor.x + 20,
            y: actor.y - spawnOffsetY,
            targetX: projTargetX,
            targetY: projTargetY,
            laneY: actor.y,
            targetHeroId: projTargetHeroId,
            hitsWall: projHitsWall,
            damage: actor.damage,
            damageType: actor.damageType,
            speed: projSpeed,
          });
        },
        (actor, tickDamage, killerId, burnProjectileType) => {
          const adjustedBurn = computeArmorDamage(tickDamage, 'magic', actor.armorType);
          const died = actor.takeHit(adjustedBurn);
          this.bus.emit('combat:dot_tick', {
            x: actor.x,
            y: actor.y - actor.hoverHeight - 28,
            damage: adjustedBurn,
            attackerId: killerId,
            projectileType: burnProjectileType,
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
        },
        (actor) => {
          this.totalDefeated++;
          this.bus.emit('combat:explosion', {
            kind: 'grenade',
            x: actor.x,
            y: actor.y - 24,
          });
          this.bus.emit('level:target_defeated', {
            id: actor.id,
            kind: actor.kind,
            score: 0,
            killerId: undefined,
            x: actor.x,
            y: actor.y,
            totalDefeated: this.totalDefeated,
          });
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
