import type { EnemyAnimClip, EnemyAnimState } from '../types';
import type { EnemyActor } from './actor_types';

export function stepSuicideLeapMotion(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>
): void {
  if (!actor.leaping || actor.animState !== 'attack') return;
  const attackClip = clips.attack;
  const releaseFrame = Math.max(
    1,
    attackClip?.releaseFrame ?? (attackClip?.frames.length ? attackClip.frames.length - 1 : 5)
  );
  const fps = Math.max(1, attackClip?.fps ?? 12);
  const leapProgress = Math.min(
    1,
    Math.max(0, (actor.frameIndex + actor.frameTimer * fps) / releaseFrame)
  );
  actor.x = actor.leapStartX + (actor.leapTargetX - actor.leapStartX) * leapProgress;
  actor.hoverHeight = actor.baseHoverHeight + Math.sin(leapProgress * Math.PI) * 22;
}

export function triggerSuicideExplosion(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  onAttackPlayer: (damage: number, actor: EnemyActor) => void,
  onSuicideExplode?: (actor: EnemyActor) => void
): void {
  actor.releaseFired = true;
  actor.leaping = false;
  actor.x = actor.leapTargetX;
  actor.hoverHeight = actor.baseHoverHeight;
  onAttackPlayer(actor.damage, actor);
  actor.alive = false;
  actor.dying = true;
  actor.animState = 'death';
  actor.frameIndex = clips.death && clips.death.frames.length > 1 ? 1 : 0;
  actor.frameTimer = 0;
  actor.hitFlashTimer = 0;
  onSuicideExplode?.(actor);
}

export function advanceDeathClip(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number
): void {
  if (actor.hoverHeight > 0) {
    actor.hoverHeight = Math.max(0, actor.hoverHeight - 150 * dt);
  }
  const deathClip = clips.death;
  if (!deathClip) {
    actor.finished = true;
    return;
  }
  actor.frameTimer += dt;
  const dur = 1 / deathClip.fps;
  while (actor.frameTimer >= dur) {
    actor.frameTimer -= dur;
    if (actor.frameIndex + 1 < deathClip.frames.length) {
      actor.frameIndex++;
    } else {
      if (actor.frameTimer > 0.35 || actor.hitFlashTimer <= -0.35) {
        actor.finished = true;
      }
      actor.hitFlashTimer -= dt;
      break;
    }
  }
}

export function advanceActorClip(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number,
  isRanged: boolean,
  onAttackPlayer: (damage: number, actor: EnemyActor) => void,
  onSpawnProjectile?: (actor: EnemyActor) => void,
  onSuicideExplode?: (actor: EnemyActor) => void
): void {
  const clip = clips[actor.animState] ?? clips.move;
  if (!clip) return;

  const tryReleaseAttack = (): boolean => {
    if (
      actor.animState !== 'attack' ||
      actor.releaseFired ||
      typeof clip.releaseFrame !== 'number' ||
      actor.frameIndex < clip.releaseFrame
    ) {
      return false;
    }
    if (actor.suicideBomb) {
      triggerSuicideExplosion(actor, clips, onAttackPlayer, onSuicideExplode);
      return true;
    }
    actor.releaseFired = true;
    if (isRanged) {
      onSpawnProjectile?.(actor);
    } else {
      onAttackPlayer(actor.damage, actor);
    }
    return false;
  };

  if (tryReleaseAttack()) return;

  const frameDuration = 1 / clip.fps;
  actor.frameTimer += dt;
  while (actor.frameTimer >= frameDuration) {
    actor.frameTimer -= frameDuration;
    if (actor.frameIndex + 1 < clip.frames.length) {
      actor.frameIndex++;
      stepSuicideLeapMotion(actor, clips);
      if (tryReleaseAttack()) return;
    } else if (clip.loop) {
      actor.frameIndex = 0;
    } else if (actor.animState === 'stealth' && actor.stealthed) {
      actor.frameIndex = clip.frames.length - 1;
      break;
    } else {
      actor.animState = 'move';
      actor.frameIndex = 0;
      break;
    }
  }
}
