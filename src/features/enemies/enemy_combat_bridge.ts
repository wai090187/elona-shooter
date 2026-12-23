import type { EnemyActor } from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EnemyProjectileKind, ProjectileKind, RegularEnemyKind } from '../../shared/types';
import levelStats from '../levels/stats.json';
import type { GroundBlocker } from '../squad/squad_manager';
import { resolveCrossbowShot, type EnemySpecialState } from './enemy_specials';
import { resolveMageEnemyShot } from './enemy_specials_extra';

export interface EnemyBlockingTarget {
  effectiveStopX: number;
  blockedByHeroId: string | undefined;
  hitsWall: boolean;
}

export function resolveEnemyBlocking(
  enemy: EnemyActor,
  stopX: number,
  groundBlockers: ReadonlyArray<GroundBlocker>,
  towerBlocker: { heroId: string; x: number; y: number } | null
): EnemyBlockingTarget {
  let effectiveStopX = stopX;
  let blockedByHeroId: string | undefined;
  let hitsWall = true;
  const isHighFlyer =
    enemy.hoverHeight >= 60 || enemy.kind === 'bird' || enemy.kind === 'bird_big';

  if (!enemy.suicideBomb) {
    if (!isHighFlyer) {
      for (const blocker of groundBlockers) {
        if (
          blocker.x < stopX + 18 &&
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
      effectiveStopX = Math.min(stopX, towerBlocker.x - 52);
      blockedByHeroId = towerBlocker.heroId;
      hitsWall = false;
    }
  }

  return { effectiveStopX, blockedByHeroId, hitsWall };
}

export function applyHitToEnemyActor(
  enemy: EnemyActor,
  params: {
    damage: number; attackerId?: string; projectileType?: ProjectileKind; knockbackX?: number;
    dotDps?: number; dotDuration?: number; slowPercent?: number; slowDuration?: number;
    freezeDuration?: number; stunDuration?: number;
  }
): boolean {
  const { damage, attackerId, projectileType, knockbackX, dotDps, dotDuration, slowPercent, slowDuration, freezeDuration, stunDuration } = params;
  if (knockbackX && knockbackX > 0) enemy.applyKnockback(knockbackX);
  if (dotDps && dotDuration) enemy.applyBurn(dotDps, dotDuration, attackerId, projectileType);
  if (slowPercent && slowDuration) enemy.applySlow(slowPercent, slowDuration);
  if (freezeDuration && freezeDuration > 0) enemy.applyFreeze(freezeDuration);
  if (stunDuration && stunDuration > 0) enemy.applyStun(stunDuration);
  return enemy.takeHit(damage);
}

export function spawnEnemyRangedAttack(
  bus: EventBus,
  actor: EnemyActor,
  stopX: number,
  groundBlockers: ReadonlyArray<GroundBlocker>,
  specialState?: EnemySpecialState
): void {
  const wallTargetX = levelStats.barricadeX - 8;
  let projTargetX = wallTargetX;
  let projTargetY = actor.y - 24;
  let projTargetHeroId: string | undefined;
  let projHitsWall = true;

  let bestX = Infinity;
  for (const blocker of groundBlockers) {
    if (
      blocker.x < stopX + 18 &&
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
  let projectileKind: EnemyProjectileKind = monsterCfg?.projectileType ?? 'stone';
  let ignoresHeavyArmor = Boolean(monsterCfg?.ignoresHeavyArmor);
  let pierceAllHeroesToWall = false;
  let splashRadius: number | undefined;
  let dotDps: number | undefined;
  let dotDuration: number | undefined;
  if (actor.kind === 'crossbow' && specialState) {
    const shot = resolveCrossbowShot(actor, specialState);
    projectileKind = shot.kind;
    ignoresHeavyArmor = shot.ignoresHeavyArmor;
    pierceAllHeroesToWall = shot.pierceAllHeroesToWall;
    if (pierceAllHeroesToWall) {
      projTargetX = wallTargetX;
      projTargetY = actor.y - 24;
      projTargetHeroId = undefined;
      projHitsWall = true;
    }
  } else if (actor.kind === 'mage_enemy' && specialState) {
    const shot = resolveMageEnemyShot(actor, specialState);
    projectileKind = shot.kind;
    splashRadius = shot.splashRadius;
    dotDps = shot.dotDps;
    dotDuration = shot.dotDuration;
  }
  const projSpeed = monsterCfg?.stoneSpeed ?? 430;
  const spawnOffsetY = actor.hoverHeight > 0 ? actor.hoverHeight + 16 : 36;

  bus.emit('enemy:projectile_spawned', {
    attackerId: actor.id, kind: projectileKind, x: actor.x + 20, y: actor.y - spawnOffsetY,
    targetX: projTargetX, targetY: projTargetY, laneY: actor.y, targetHeroId: projTargetHeroId,
    hitsWall: projHitsWall, ignoresHeavyArmor, pierceAllHeroesToWall, damage: actor.damage,
    damageType: actor.damageType, speed: projSpeed, splashRadius, dotDps, dotDuration,
  });
}
