import type { EnemyActor } from '../../shared/actor_factory';
import { computeArmorDamage } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import type { ProjectileKind } from '../../shared/types';
import type { GroundBlocker } from '../squad/squad_manager';
import { resolveEnemyBlocking, spawnEnemyRangedAttack } from './enemy_combat_bridge';
import { buildMeleeAttackExtras, type EnemySpecialState } from './enemy_specials';

export function tickEnemyActor(params: {
  bus: EventBus;
  enemy: EnemyActor;
  dt: number;
  stopX: number;
  groundBlockers: ReadonlyArray<GroundBlocker>;
  towerBlocker: { heroId: string; x: number; y: number } | null;
  speedMultiplier?: number;
  specialState?: EnemySpecialState;
  onDefeated: (actor: EnemyActor, score: number, killerId?: string) => void;
}): void {
  const {
    bus,
    enemy,
    dt,
    stopX,
    groundBlockers,
    towerBlocker,
    speedMultiplier = 1,
    specialState,
    onDefeated,
  } = params;
  const { effectiveStopX, blockedByHeroId, hitsWall } = resolveEnemyBlocking(
    enemy,
    stopX,
    groundBlockers,
    towerBlocker
  );

  enemy.update(
    dt,
    effectiveStopX,
    (damage, actor) => {
      const extras = specialState ? buildMeleeAttackExtras(actor, specialState) : {};
      bus.emit('level:target_attacked_player', {
        attackerId: actor.id,
        damage,
        damageType: actor.damageType,
        isFlying: actor.hoverHeight >= 60 || actor.kind === 'bird' || actor.kind === 'bird_big',
        attackerY: actor.y,
        attackerX: actor.x,
        targetHeroId: blockedByHeroId,
        hitsWall,
        ...extras,
      });
    },
    (actor) => spawnEnemyRangedAttack(bus, actor, stopX, groundBlockers, specialState),
    (actor: EnemyActor, tickDamage: number, killerId?: string, burnProj?: ProjectileKind) => {
      const adjustedBurn = computeArmorDamage(tickDamage, 'magic', actor.armorType);
      const died = actor.takeHit(adjustedBurn);
      bus.emit('combat:dot_tick', {
        x: actor.x,
        y: actor.y - actor.hoverHeight - 28,
        damage: adjustedBurn,
        attackerId: killerId,
        projectileType: burnProj,
      });
      if (died) onDefeated(actor, actor.score, killerId);
    },
    (actor) => {
      bus.emit('combat:explosion', { kind: 'grenade', x: actor.x, y: actor.y - 24 });
      onDefeated(actor, 0, undefined);
    },
    speedMultiplier
  );
}
