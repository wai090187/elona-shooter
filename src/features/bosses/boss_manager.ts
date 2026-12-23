import { syncEnemyActorRuntimeStats, toTargetSnapshot, type EnemyActor } from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import { isBossKind, type BossKind, type TargetSnapshot } from '../../shared/types';
import type { GroundBlocker } from '../squad/squad_manager';
import { applyHitToBossActor, tickBossActor } from './boss_combat_bridge';
import { createGhostBlade } from './ghost_blade/ghost_blade';
import { createKingBoss } from './king_boss/king_boss';
import { createSlimeBoss } from './slime_boss/slime_boss';

export const BOSS_KINDS: readonly BossKind[] = ['slime_boss', 'ghost_blade', 'king_boss'];

export { isBossKind };

export function createBossActor(kind: BossKind, id: number, x: number, y: number): EnemyActor {
  if (kind === 'slime_boss') return createSlimeBoss(id, x, y);
  if (kind === 'king_boss') return createKingBoss(id, x, y);
  return createGhostBlade(id, x, y);
}

export class BossManager {
  private readonly bus: EventBus;
  private readonly stopX: number;
  private bosses: EnemyActor[] = [];
  private nextBossId = 10000;
  private totalDefeated = 0;
  private threatRank = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stopX: number) {
    this.bus = bus;
    this.stopX = stopX;
    this.unsubscribers.push(
      this.bus.on('level:spawn_boss', ({ kind, x, y }) => this.spawnBoss(kind, x, y)),
      this.bus.on('level:reset_enemies', () => this.reset()),
      this.bus.on('squad:updated', ({ teamPassives }) => {
        this.threatRank = teamPassives.threat ?? 0;
      }),
      this.bus.on('combat:projectile_hit', (hit) => {
        const boss = this.bosses.find((b) => b.id === hit.targetId && b.alive);
        if (boss && applyHitToBossActor(boss, hit)) this.recordDefeated(boss, hit.attackerId);
      }),
      this.bus.on('combat:wall_reflect_hit', ({ targetId, damage }) => {
        const boss = this.bosses.find((b) => b.id === targetId && b.alive);
        if (!boss) return;
        const died = boss.takeHit(damage);
        this.bus.emit('combat:wall_reflected', {
          x: boss.x,
          y: boss.y - boss.hoverHeight - 38,
          damage,
        });
        if (died) this.recordDefeated(boss);
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      }),
      this.bus.on('settings:updated', () => {
        for (const boss of this.bosses) syncEnemyActorRuntimeStats(boss);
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
    this.bosses.push(createBossActor(kind, this.nextBossId++, x, y));
  }

  private recordDefeated(actor: EnemyActor, killerId?: string): void {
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

  update(dt: number, groundBlockers: ReadonlyArray<GroundBlocker> = []): void {
    if (this.paused) return;
    const threatStep = Math.max(0, runtimeConfig.passives.team.threat?.stepPercent ?? 5);
    const speedMultiplier = Math.max(0.1, 1 - Math.min(90, this.threatRank * threatStep) / 100);
    for (const boss of this.bosses) {
      tickBossActor({
        bus: this.bus,
        boss,
        dt,
        stopX: this.stopX,
        groundBlockers,
        speedMultiplier,
        onDefeated: (actor, killerId) => this.recordDefeated(actor, killerId),
      });
    }
    this.bosses = this.bosses.filter((b) => !b.finished);
    this.emitBosses();
  }

  private emitBosses(): void {
    this.bus.emit('level:bosses_updated', { targets: this.getBosses() });
  }
}
