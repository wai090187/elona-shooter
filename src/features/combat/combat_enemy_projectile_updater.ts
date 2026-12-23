import type { EventBus } from '../../shared/event_bus';
import type {
  ActiveEffect,
  EnemyProjectile,
  SpawnEnemyProjectilePayload,
} from './combat_types';

export function createEnemyProjectile(
  id: number,
  payload: SpawnEnemyProjectilePayload
): EnemyProjectile {
  const dist = Math.hypot(payload.targetX - payload.x, payload.targetY - payload.y);
  const duration = Math.max(0.5, dist / Math.max(180, payload.speed));
  return {
    id,
    attackerId: payload.attackerId,
    kind: payload.kind,
    startX: payload.x,
    startY: payload.y,
    targetX: payload.targetX,
    targetY: payload.targetY,
    laneY: payload.laneY ?? payload.targetY,
    targetHeroId: payload.targetHeroId,
    hitsWall: payload.hitsWall,
    ignoresHeavyArmor: payload.ignoresHeavyArmor,
    pierceAllHeroesToWall: payload.pierceAllHeroesToWall,
    hitHeroIds: payload.pierceAllHeroesToWall ? new Set<string>() : undefined,
    x: payload.x,
    y: payload.y,
    age: 0,
    duration,
    damage: payload.damage,
    damageType: payload.damageType ?? 'crush',
    rotation: 0,
    splashRadius: payload.splashRadius,
    dotDps: payload.dotDps,
    dotDuration: payload.dotDuration,
  };
}

export function stepEnemyProjectiles(params: {
  bus: EventBus;
  enemyProjectiles: readonly EnemyProjectile[];
  dt: number;
  allocId: () => number;
  pushEffect: (effect: ActiveEffect) => void;
}): EnemyProjectile[] {
  const { bus, enemyProjectiles, dt, allocId, pushEffect } = params;
  const surviving: EnemyProjectile[] = [];

  for (const ep of enemyProjectiles) {
    const prevX = ep.x;
    ep.age += dt;
    const t = Math.min(1, ep.age / ep.duration);
    ep.x = ep.startX + (ep.targetX - ep.startX) * t;
    const linearY = ep.startY + (ep.targetY - ep.startY) * t;
    const isBolt = ep.kind === 'bolt' || ep.kind === 'crossbow_skill_bolt' || ep.kind === 'mage_frost_bolt';
    const arcPeak = isBolt ? 0 : ep.kind === 'pellet' ? 14 : ep.kind === 'fireball' || ep.kind === 'mage_fireball' ? 16 : 58;
    ep.y = linearY - 4 * arcPeak * t * (1 - t);
    ep.rotation += dt * (isBolt || ep.kind === 'fireball' || ep.kind === 'mage_fireball' ? 0 : ep.kind === 'pellet' ? 14 : 9);

    if (ep.pierceAllHeroesToWall && ep.hitHeroIds) {
      bus.emit('enemy:piercing_bolt_tick', {
        attackerId: ep.attackerId,
        prevX,
        nextX: ep.x,
        laneY: ep.laneY,
        damage: ep.damage,
        damageType: ep.damageType,
        ignoresHeavyArmor: ep.ignoresHeavyArmor,
        hitHeroIds: ep.hitHeroIds,
      });
    }

    if (t >= 1) {
      if (ep.kind === 'bomb') {
        pushEffect({
          id: allocId(),
          type: 'enemy_bomb_explosion',
          x: ep.targetX,
          y: ep.targetY,
          direction: 1,
          age: 0,
          lifetime: 0.42,
        });
        bus.emit('combat:explosion', {
          kind: 'grenade',
          x: ep.targetX,
          y: ep.targetY,
        });
      } else if (ep.kind === 'fireball' || ep.kind === 'mage_fireball') {
        pushEffect({ id: allocId(), type: 'enemy_fireball_impact', x: ep.targetX, y: ep.targetY, direction: 1, age: 0, lifetime: 0.34 });
      }
      bus.emit('level:target_attacked_player', {
        attackerId: ep.attackerId, damage: ep.damage, damageType: ep.damageType, isFlying: false,
        attackerY: ep.laneY, attackerX: ep.targetX, targetHeroId: ep.targetHeroId, hitsWall: ep.hitsWall,
        ignoresHeavyArmor: ep.ignoresHeavyArmor, splashRadius: ep.splashRadius, dotDps: ep.dotDps, dotDuration: ep.dotDuration,
      });
    } else {
      surviving.push(ep);
    }
  }

  return surviving;
}
