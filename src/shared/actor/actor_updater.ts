import type { EnemyAnimClip, EnemyAnimState, ProjectileKind } from '../types';
import type { EnemyActor } from './actor_types';

function stepEnemyTimers(
  actor: EnemyActor,
  dt: number,
  onBurnTick?: (
    actor: EnemyActor,
    damage: number,
    killerId?: string,
    projectileType?: ProjectileKind
  ) => void
): boolean {
  if (actor.burnTimer > 0) {
    actor.burnTimer = Math.max(0, actor.burnTimer - dt);
    actor.burnTickTimer += dt;
    while (actor.burnTickTimer >= 0.5 && actor.alive) {
      actor.burnTickTimer -= 0.5;
      const tickDamage = Math.max(1, Math.round(actor.burnDps * 0.5));
      onBurnTick?.(actor, tickDamage, actor.burnKillerId, actor.burnProjectileType);
    }
    if (actor.dying || !actor.alive) return false;
  }

  if (actor.slowTimer > 0) {
    actor.slowTimer = Math.max(0, actor.slowTimer - dt);
    if (actor.slowTimer <= 0) {
      actor.slowPercent = 0;
    }
  }

  if (actor.freezeTimer > 0) {
    actor.freezeTimer = Math.max(0, actor.freezeTimer - dt);
  }

  if (actor.stunTimer > 0) {
    actor.stunTimer = Math.max(0, actor.stunTimer - dt);
  }

  if (actor.hitFlashTimer > 0) {
    actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
  }
  return true;
}

function stepEnemyStealth(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number
): void {
  if (actor.stealthDuration <= 0 || actor.stealthCooldown <= 0 || !clips.stealth) return;
  if (actor.stealthed) {
    actor.stealthTimer = Math.max(0, actor.stealthTimer - dt);
    if (actor.stealthTimer <= 0) {
      actor.stealthed = false;
      if (actor.animState === 'stealth') {
        actor.animState = 'move';
        actor.frameIndex = 0;
        actor.frameTimer = 0;
      }
    }
  } else if (actor.animState === 'move') {
    actor.stealthCooldownTimer = Math.max(0, actor.stealthCooldownTimer - dt);
    if (actor.stealthCooldownTimer <= 0) {
      actor.stealthed = true;
      actor.stealthTimer = actor.stealthDuration;
      actor.stealthCooldownTimer = actor.stealthCooldown;
      actor.animState = 'stealth';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
    }
  }
}

function clearEnemyStealth(actor: EnemyActor): void {
  if (!actor.stealthed) return;
  actor.stealthed = false;
  actor.stealthTimer = 0;
  if (actor.animState === 'stealth') {
    actor.animState = 'move';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
  }
}

function stepSuicideLeapMotion(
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

function triggerSuicideExplosion(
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

function advanceDeathClip(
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

export function advanceEnemyActorUpdate(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dt: number,
  barricadeStopX: number,
  onAttackPlayer: (damage: number, actor: EnemyActor) => void,
  onSpawnProjectile?: (actor: EnemyActor) => void,
  onBurnTick?: (actor: EnemyActor, damage: number, killerId?: string) => void,
  onSuicideExplode?: (actor: EnemyActor) => void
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
  const effectiveStopX = Math.min(barricadeStopX, actor.stopDistance);
  const isRanged = Number.isFinite(actor.stopDistance);
  const leapDist = actor.suicideBomb ? Math.max(24, actor.leapDistance) : 0;
  const attackReachX = effectiveStopX - (isRanged ? 0 : Math.max(14, leapDist));

  if (actor.x < attackReachX) {
    if (actor.animState !== 'attack') {
      actor.x += actor.speed * slowMult * dt;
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
        actor.x = Math.min(effectiveStopX, actor.x + actor.speed * slowMult * dt);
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

  const clip = clips[actor.animState] ?? clips.move;
  if (!clip) return;

  if (
    actor.animState === 'attack' &&
    !actor.releaseFired &&
    typeof clip.releaseFrame === 'number' &&
    actor.frameIndex >= clip.releaseFrame
  ) {
    if (actor.suicideBomb) {
      triggerSuicideExplosion(actor, clips, onAttackPlayer, onSuicideExplode);
      return;
    }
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
      stepSuicideLeapMotion(actor, clips);
      if (
        actor.animState === 'attack' &&
        !actor.releaseFired &&
        typeof clip.releaseFrame === 'number' &&
        actor.frameIndex >= clip.releaseFrame
      ) {
        if (actor.suicideBomb) {
          triggerSuicideExplosion(actor, clips, onAttackPlayer, onSuicideExplode);
          return;
        }
        actor.releaseFired = true;
        if (isRanged) {
          onSpawnProjectile?.(actor);
        } else {
          onAttackPlayer(actor.damage, actor);
        }
      }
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

export function applyEnemyActorHit(
  actor: EnemyActor,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  damage: number
): boolean {
  if (!actor.alive) return false;
  actor.stealthed = false;
  actor.stealthTimer = 0;
  actor.hp = Math.max(0, actor.hp - damage);
  actor.hitFlashTimer = 0.16;
  if (actor.hp <= 0) {
    actor.alive = false;
    actor.leaping = false;
    actor.hoverHeight = actor.baseHoverHeight;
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
    actor.leaping = false;
    actor.hoverHeight = actor.baseHoverHeight;
    actor.animState = 'hurt';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
  }
}

export function applyEnemyActorBurn(
  actor: EnemyActor,
  dps: number,
  duration: number,
  attackerId?: string,
  projectileType?: ProjectileKind
): void {
  if (!actor.alive || dps <= 0 || duration <= 0) return;
  actor.burnDps = Math.max(actor.burnDps, dps);
  actor.burnTimer = Math.max(actor.burnTimer, duration);
  if (attackerId) actor.burnKillerId = attackerId;
  if (projectileType) actor.burnProjectileType = projectileType;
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

export function applyEnemyActorFreeze(actor: EnemyActor, duration: number): void {
  if (!actor.alive || duration <= 0) return;
  actor.freezeTimer = Math.max(actor.freezeTimer, duration);
  if (actor.stealthed) {
    actor.stealthed = false;
    actor.stealthTimer = 0;
  }
  if (actor.leaping) {
    actor.leaping = false;
    actor.hoverHeight = actor.baseHoverHeight;
  }
}

export function applyEnemyActorStun(actor: EnemyActor, duration: number): void {
  if (!actor.alive || duration <= 0) return;
  actor.stunTimer = Math.max(actor.stunTimer, duration);
  if (actor.stealthed) {
    actor.stealthed = false;
    actor.stealthTimer = 0;
  }
  if (actor.leaping || actor.animState === 'attack') {
    actor.leaping = false;
    actor.hoverHeight = actor.baseHoverHeight;
    actor.animState = 'hurt';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
  }
}
