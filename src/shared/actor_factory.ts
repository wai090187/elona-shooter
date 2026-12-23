import { getRuntimeUnitStats } from './runtime_config';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats, ProjectileKind } from './types';
import { computeUnitScore, type EnemyActor } from './actor/actor_types';
import {
  advanceEnemyActorUpdate,
  applyEnemyActorBurn,
  applyEnemyActorFreeze,
  applyEnemyActorHit,
  applyEnemyActorKnockback,
  applyEnemyActorSlow,
  applyEnemyActorStun,
} from './actor/actor_updater';

export {
  computeUnitScore,
  toTargetSnapshot,
  syncEnemyActorRuntimeStats,
  type EnemyActor,
} from './actor/actor_types';

export function createEnemyActorFromData(
  id: number,
  x: number,
  y: number,
  fallbackStats: EnemyStats,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>
): EnemyActor {
  const stats = getRuntimeUnitStats(fallbackStats.id) ?? fallbackStats;
  const baseHoverHeight = stats.hoverHeight ?? 0;
  const rangeJitter = stats.attackRangeX ? ((id * 37) % 90) - 45 : 0;
  const stopDistance = stats.attackRangeX ? stats.attackRangeX + rangeJitter : Infinity;

  const actor: EnemyActor = {
    id,
    kind: stats.id,
    armorType: stats.armorType,
    damageType: stats.damageType,
    dodgeChancePercent: Math.max(0, Math.min(100, stats.dodgeChancePercent ?? 0)),
    x,
    y,
    hoverHeight: baseHoverHeight,
    baseHoverHeight,
    hitboxOffsetY: stats.hitboxOffsetY ?? 20,
    hitboxHeight: stats.hitboxHeight ?? 8,
    weakSpotType: stats.weakSpotType ?? 'front',
    weakSpotOffsetX: stats.weakSpotOffsetX ?? 12,
    weakSpotOffsetY: stats.weakSpotOffsetY ?? 20,
    weakSpotRadius: stats.weakSpotRadius ?? 10,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    speed: stats.speed,
    damage: stats.damage,
    score: computeUnitScore(stats.maxHp, stats.damage),
    attackInterval: stats.attackInterval,
    radius: stats.radius,
    spriteScale: stats.spriteScale,
    stopDistance,
    alive: true,
    dying: false,
    finished: false,
    animState: 'move',
    frameIndex: 0,
    frameTimer: 0,
    hitFlashTimer: 0,
    attackTimer: stats.attackInterval * 0.78,
    releaseFired: false,
    burnDps: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    burnKillerId: undefined,
    burnProjectileType: undefined,
    slowPercent: 0,
    slowTimer: 0,
    freezeTimer: 0,
    stunTimer: 0,
    stealthed: false,
    stealthTimer: 0,
    stealthCooldownTimer: stats.stealthCooldown ? 1.2 : 0,
    stealthDuration: stats.stealthDuration ?? 0,
    stealthCooldown: stats.stealthCooldown ?? 0,
    suicideBomb: Boolean(stats.suicideBomb),
    leapDistance: stats.leapDistance ?? 0,
    leaping: false,
    leapStartX: x,
    leapTargetX: x,
    update(
      dt,
      barricadeStopX,
      onAttackPlayer,
      onSpawnProjectile,
      onBurnTick,
      onSuicideExplode,
      speedMultiplier
    ) {
      advanceEnemyActorUpdate(
        actor,
        clips,
        dt,
        barricadeStopX,
        onAttackPlayer,
        onSpawnProjectile,
        onBurnTick,
        onSuicideExplode,
        speedMultiplier
      );
    },
    takeHit(damage: number): boolean {
      return applyEnemyActorHit(actor, clips, damage);
    },
    applyKnockback(dx: number): void {
      applyEnemyActorKnockback(actor, dx);
    },
    applyBurn(
      dps: number,
      duration: number,
      attackerId?: string,
      projectileType?: ProjectileKind
    ): void {
      applyEnemyActorBurn(actor, dps, duration, attackerId, projectileType);
    },
    applySlow(percent: number, duration: number): void {
      applyEnemyActorSlow(actor, percent, duration);
    },
    applyFreeze(duration: number): void {
      applyEnemyActorFreeze(actor, duration);
    },
    applyStun(duration: number): void {
      applyEnemyActorStun(actor, duration);
    },
  };

  return actor;
}
