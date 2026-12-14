import {
  syncEnemyActorRuntimeStats,
  toTargetSnapshot,
  type EnemyActor,
} from '../../shared/actor_factory';
import { computeArmorDamage } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import type { BossKind, EnemyKind, ProjectileKind, TargetSnapshot } from '../../shared/types';
import type { GroundBlocker } from '../squad/squad_manager';
import { createGhostBlade } from './ghost_blade/ghost_blade';
import { createSlimeBoss } from './slime_boss/slime_boss';

export const BOSS_KINDS: readonly BossKind[] = ['slime_boss', 'ghost_blade'];

export function isBossKind(kind: EnemyKind): kind is BossKind {
  return kind === 'slime_boss' || kind === 'ghost_blade';
}

export function createBossActor(kind: BossKind, id: number, x: number, y: number): EnemyActor {
  return kind === 'slime_boss' ? createSlimeBoss(id, x, y) : createGhostBlade(id, x, y);
}

export class BossManager {
  private readonly bus: EventBus;
  private readonly stopX: number;
  private bosses: EnemyActor[] = [];
  private nextBossId = 10000;
  private totalDefeated = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stopX: number) {
    this.bus = bus;
    this.stopX = stopX;

    this.unsubscribers.push(
      this.bus.on('level:spawn_boss', ({ kind, x, y }) => this.spawnBoss(kind, x, y)),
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
        for (const boss of this.bosses) {
          syncEnemyActorRuntimeStats(boss);
        }
        this.emitBosses();
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getBosses(): TargetSnapshot[] {
    return this.bosses.map(toTargetSnapshot);
  }

  reset(): void {
    this.bosses = [];
    this.totalDefeated = 0;
    this.emitBosses();
  }

  spawnBoss(kind: BossKind, x: number, y: number): void {
    const id = this.nextBossId++;
    this.bosses.push(createBossActor(kind, id, x, y));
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
    const boss = this.bosses.find((b) => b.id === targetId && b.alive);
    if (!boss) return;

    if (knockbackX && knockbackX > 0) {
      boss.applyKnockback(Math.round(knockbackX * 0.55));
    }
    if (dotDps && dotDuration) {
      boss.applyBurn(dotDps, dotDuration, attackerId, projectileType);
    }
    if (slowPercent && slowDuration) {
      boss.applySlow(slowPercent, slowDuration);
    }
    if (freezeDuration && freezeDuration > 0) {
      boss.applyFreeze(freezeDuration);
    }
    if (stunDuration && stunDuration > 0) {
      boss.applyStun(stunDuration);
    }

    const died = boss.takeHit(damage);
    if (died) {
      this.totalDefeated++;
      this.bus.emit('level:target_defeated', {
        id: boss.id,
        kind: boss.kind,
        score: boss.score,
        killerId: attackerId,
        x: boss.x,
        y: boss.y,
        totalDefeated: this.totalDefeated,
      });
    }
  }

  update(dt: number, groundBlockers: ReadonlyArray<GroundBlocker> = []): void {
    if (this.paused) return;

    for (const boss of this.bosses) {
      let effectiveStopX = this.stopX;
      let blockedByHeroId: string | undefined;
      let hitsWall = true;

      if (boss.hoverHeight <= 20) {
        for (const blocker of groundBlockers) {
          if (
            blocker.x < this.stopX + 18 &&
            Math.abs(blocker.y - boss.y) <= blocker.hitRangeY + 14 &&
            boss.x <= blocker.x + 62
          ) {
            const candidateStopX = Math.max(40, blocker.x - 52);
            if (candidateStopX < effectiveStopX) {
              effectiveStopX = candidateStopX;
              blockedByHeroId = blocker.heroId;
              hitsWall = false;
            }
          }
        }
      }

      boss.update(
        dt,
        effectiveStopX,
        (damage, actor) => {
          this.bus.emit('level:target_attacked_player', {
            damage,
            damageType: actor.damageType,
            isFlying: actor.hoverHeight > 20,
            attackerY: actor.y,
            attackerX: actor.x,
            targetHeroId: blockedByHeroId,
            hitsWall,
          });
          this.bus.emit('enemy:boss_attacked', {
            kind: actor.kind as BossKind,
            x: actor.x,
            y: actor.y,
            damage,
            damageType: actor.damageType,
          });
        },
        undefined,
        (actor, tickDamage, killerId, burnProjectileType) => {
          const adjustedBurn = computeArmorDamage(tickDamage, 'magic', actor.armorType);
          const died = actor.takeHit(adjustedBurn);
          this.bus.emit('combat:dot_tick', {
            x: actor.x,
            y: actor.y - actor.hoverHeight - 38,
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
        }
      );
    }

    this.bosses = this.bosses.filter((b) => !b.finished);
    this.emitBosses();
  }

  private emitBosses(): void {
    this.bus.emit('level:bosses_updated', {
      targets: this.getBosses(),
    });
  }
}
