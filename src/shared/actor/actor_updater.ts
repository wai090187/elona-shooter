import type { EnemyAnimClip, EnemyAnimState } from '../types';
import {
  advanceActorClip,
  advanceDeathClip,
  stepSuicideLeapMotion,
} from './actor_combat_motion';
import {
  applyEnemyActorBurn,
  applyEnemyActorFreeze,
  applyEnemyActorHit,
  applyEnemyActorKnockback,
  applyEnemyActorSlow,
  applyEnemyActorStun,
  clearEnemyStealth,
  stepEnemyStealth,
  stepEnemyTimers,
} from './actor_status';
import type { EnemyActor } from './actor_types';

export {
  applyEnemyActorBurn,
  applyEnemyActorFreeze,
  applyEnemyActorHit,
  applyEnemyActorKnockback,
  applyEnemyActorSlow,
  applyEnemyActorStun,
};

export function advanceEnemyActorUpdate(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number,
  barricadeStopX: number,
  onAttackPlayer: (damage: number, actor: EnemyActor) => void,
  onSpawnProjectile?: (actor: EnemyActor) => void,
  onBurnTick?: (actor: EnemyActor, damage: number, killerId?: string) => void,
  onSuicideExplode?: (actor: EnemyActor) => void,
  speedMultiplier = 1
): void {
  if (actor.finished) return;

  if (actor.dying) {
    advanceDeathClip(actor, clips, dt);
    return;
  }

  if (!actor.alive) {
    actor.finished = true;
    return;
  }

  if (!stepEnemyTimers(actor, dt, onBurnTick)) return;

  if (actor.freezeTimer > 0 || actor.stunTimer > 0) {
    return;
  }

  const slowMult = actor.slowTimer > 0 ? Math.max(0.1, 1 - actor.slowPercent / 100) : 1;
  const effMult = slowMult * Math.max(0.1, speedMultiplier);
  const effectiveStopX = Math.min(barricadeStopX, actor.stopDistance);
  const isRanged = Number.isFinite(actor.stopDistance);
  const leapDist = actor.suicideBomb ? Math.max(24, actor.leapDistance) : 0;
  const attackReachX = effectiveStopX - (isRanged ? 0 : Math.max(14, leapDist));

  if (actor.x < attackReachX) {
    if (actor.animState !== 'attack') {
      actor.x += actor.speed * effMult * dt;
    }
    if (actor.animState === 'hurt' && actor.hitFlashTimer <= 0) {
      actor.animState = 'move';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
    }
    stepEnemyStealth(actor, clips, dt);
  } else {
    clearEnemyStealth(actor);
    if (actor.suicideBomb) {
      if (!actor.leaping && actor.animState !== 'attack') {
        actor.leaping = true;
        actor.leapStartX = actor.x;
        actor.leapTargetX = effectiveStopX;
        actor.animState = 'attack';
        actor.frameIndex = 0;
        actor.frameTimer = 0;
        actor.releaseFired = false;
      } else if (actor.leaping) {
        actor.leapTargetX = effectiveStopX;
      }
    } else {
      if (actor.x < effectiveStopX && actor.animState !== 'attack') {
        actor.x = Math.min(effectiveStopX, actor.x + actor.speed * effMult * dt);
      }
      actor.attackTimer += dt;
      if (actor.attackTimer >= actor.attackInterval && actor.animState !== 'attack') {
        actor.attackTimer = 0;
        actor.animState = 'attack';
        actor.frameIndex = 0;
        actor.frameTimer = 0;
        actor.releaseFired = false;
        if (!isRanged && typeof clips.attack?.releaseFrame !== 'number') {
          actor.releaseFired = true;
          onAttackPlayer(actor.damage, actor);
        }
      }
    }
  }

  stepSuicideLeapMotion(actor, clips);
  advanceActorClip(
    actor,
    clips,
    dt,
    isRanged,
    onAttackPlayer,
    onSpawnProjectile,
    onSuicideExplode
  );
}
