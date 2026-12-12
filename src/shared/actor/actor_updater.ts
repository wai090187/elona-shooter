import type { EnemyAnimClip, EnemyAnimState } from '../types';
import type { EnemyActor } from './actor_types';

export function advanceEnemyActorUpdate(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number,
  barricadeStopX: number,
  onAttackPlayer: (damage: number, actor: EnemyActor) => void,
  onSpawnProjectile?: (actor: EnemyActor) => void,
  onBurnTick?: (actor: EnemyActor, damage: number, killerId?: string) => void
): void {
  if (actor.finished) return;

  if (actor.dying) {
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
    return;
  }

  if (!actor.alive) {
    actor.finished = true;
    return;
  }

  if (actor.burnTimer > 0) {
    actor.burnTimer = Math.max(0, actor.burnTimer - dt);
    actor.burnTickTimer += dt;
    while (actor.burnTickTimer >= 0.5 && actor.alive) {
      actor.burnTickTimer -= 0.5;
      const tickDamage = Math.max(1, Math.round(actor.burnDps * 0.5));
      onBurnTick?.(actor, tickDamage, actor.burnKillerId);
    }
    if (actor.dying || !actor.alive) return;
  }

  if (actor.slowTimer > 0) {
    actor.slowTimer = Math.max(0, actor.slowTimer - dt);
    if (actor.slowTimer <= 0) {
      actor.slowPercent = 0;
    }
  }

  if (actor.hitFlashTimer > 0) {
    actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
  }

  const slowMult = actor.slowTimer > 0 ? Math.max(0.1, 1 - actor.slowPercent / 100) : 1;
  const effectiveStopX = Math.min(barricadeStopX, actor.stopDistance);
  const isRanged = Number.isFinite(actor.stopDistance);
  const attackReachX = effectiveStopX - (isRanged ? 0 : 14);

  if (actor.x < attackReachX) {
    if (actor.animState !== 'attack') {
      actor.x += actor.speed * slowMult * dt;
    }
    if (actor.animState === 'hurt' && actor.hitFlashTimer <= 0) {
      actor.animState = 'move';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
    }
  } else {
    if (actor.x < effectiveStopX && actor.animState !== 'attack') {
      actor.x = Math.min(effectiveStopX, actor.x + actor.speed * slowMult * dt);
    }
    actor.attackTimer += dt;
    if (actor.attackTimer >= actor.attackInterval && actor.animState !== 'attack') {
      actor.attackTimer = 0;
      actor.animState = 'attack';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
      actor.releaseFired = false;
      const attackClip = clips.attack;
      if (!isRanged && typeof attackClip?.releaseFrame !== 'number') {
        actor.releaseFired = true;
        onAttackPlayer(actor.damage, actor);
      }
    }
  }

  const clip = clips[actor.animState] ?? clips.move;
  if (!clip) return;

  if (
    actor.animState === 'attack' &&
    !actor.releaseFired &&
    typeof clip.releaseFrame === 'number' &&
    actor.frameIndex >= clip.releaseFrame
  ) {
    actor.releaseFired = true;
    if (isRanged) {
      onSpawnProjectile?.(actor);
    } else {
      onAttackPlayer(actor.damage, actor);
    }
  }

  const frameDuration = 1 / clip.fps;
  actor.frameTimer += dt;
  while (actor.frameTimer >= frameDuration) {
    actor.frameTimer -= frameDuration;
    if (actor.frameIndex + 1 < clip.frames.length) {
      actor.frameIndex++;
      if (
        actor.animState === 'attack' &&
        !actor.releaseFired &&
        typeof clip.releaseFrame === 'number' &&
        actor.frameIndex >= clip.releaseFrame
      ) {
        actor.releaseFired = true;
        if (isRanged) {
          onSpawnProjectile?.(actor);
        } else {
          onAttackPlayer(actor.damage, actor);
        }
      }
    } else if (clip.loop) {
      actor.frameIndex = 0;
    } else {
      actor.animState = 'move';
      actor.frameIndex = 0;
      break;
    }
  }
}

export function applyEnemyActorHit(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  damage: number
): boolean {
  if (!actor.alive) return false;
  actor.hp = Math.max(0, actor.hp - damage);
  actor.hitFlashTimer = 0.16;
  if (actor.hp <= 0) {
    actor.alive = false;
    if (clips.death && clips.death.frames.length > 0) {
      actor.dying = true;
      actor.animState = 'death';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
    } else {
      actor.finished = true;
    }
    return true;
  }
  if (actor.animState !== 'attack') {
    actor.animState = 'hurt';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
  }
  return false;
}

export function applyEnemyActorKnockback(actor: EnemyActor, dx: number): void {
  if (!actor.alive || dx <= 0) return;
  actor.x = Math.max(-24, actor.x - dx);
  if (actor.animState === 'attack') {
    actor.animState = 'hurt';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
  }
}

export function applyEnemyActorBurn(
  actor: EnemyActor,
  dps: number,
  duration: number,
  attackerId?: string
): void {
  if (!actor.alive || dps <= 0 || duration <= 0) return;
  actor.burnDps = Math.max(actor.burnDps, dps);
  actor.burnTimer = Math.max(actor.burnTimer, duration);
  if (attackerId) actor.burnKillerId = attackerId;
}

export function applyEnemyActorSlow(
  actor: EnemyActor,
  percent: number,
  duration: number
): void {
  if (!actor.alive || percent <= 0 || duration <= 0) return;
  actor.slowPercent = Math.max(actor.slowPercent, Math.min(90, percent));
  actor.slowTimer = Math.max(actor.slowTimer, duration);
}
