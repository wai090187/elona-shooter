import type { EnemyActor } from '../../shared/actor_factory';
import { computeArmorDamage } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import type { BossKind, ProjectileKind } from '../../shared/types';
import type { GroundBlocker } from '../squad/squad_manager';

export function applyHitToBossActor(
  boss: EnemyActor,
  hit: {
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
  }
): boolean {
  if (hit.knockbackX && hit.knockbackX > 0) boss.applyKnockback(Math.round(hit.knockbackX * 0.55));
  if (hit.dotDps && hit.dotDuration) boss.applyBurn(hit.dotDps, hit.dotDuration, hit.attackerId, hit.projectileType);
  if (hit.slowPercent && hit.slowDuration) boss.applySlow(hit.slowPercent, hit.slowDuration);
  if (hit.freezeDuration && hit.freezeDuration > 0) boss.applyFreeze(hit.freezeDuration);
  if (hit.stunDuration && hit.stunDuration > 0) boss.applyStun(hit.stunDuration);
  return boss.takeHit(hit.damage);
}

export function tickBossActor(params: {
  bus: EventBus;
  boss: EnemyActor;
  dt: number;
  stopX: number;
  groundBlockers: ReadonlyArray<GroundBlocker>;
  speedMultiplier?: number;
  onDefeated: (actor: EnemyActor, killerId?: string) => void;
}): void {
  const { bus, boss, dt, stopX, groundBlockers, speedMultiplier = 1, onDefeated } = params;
  let effectiveStopX = stopX;
  let blockedByHeroId: string | undefined;
  let hitsWall = true;

  if (boss.hoverHeight <= 20) {
    for (const blocker of groundBlockers) {
      if (
        blocker.x < stopX + 18 &&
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
      bus.emit('level:target_attacked_player', {
        attackerId: actor.id,
        damage,
        damageType: actor.damageType,
        isFlying: actor.hoverHeight > 20,
        attackerY: actor.y,
        attackerX: actor.x,
        targetHeroId: blockedByHeroId,
        hitsWall,
      });
      bus.emit('enemy:boss_attacked', {
        kind: actor.kind as BossKind,
        x: actor.x,
        y: actor.y,
        damage,
        damageType: actor.damageType,
      });
    },
    undefined,
    (actor: EnemyActor, tickDamage: number, killerId?: string, burnProj?: ProjectileKind) => {
      const adjustedBurn = computeArmorDamage(tickDamage, 'magic', actor.armorType);
      const died = actor.takeHit(adjustedBurn);
      bus.emit('combat:dot_tick', {
        x: actor.x,
        y: actor.y - actor.hoverHeight - 38,
        damage: adjustedBurn,
        attackerId: killerId,
        projectileType: burnProj,
      });
      if (died) onDefeated(actor, killerId);
    },
    undefined,
    speedMultiplier
  );
}
