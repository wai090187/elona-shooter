import type { EnemyAnimClip, EnemyAnimState, ProjectileKind } from '../types';
import type { EnemyActor } from './actor_types';

export function stepEnemyTimers(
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

export function stepEnemyStealth(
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

export function clearEnemyStealth(actor: EnemyActor): void {
  if (!actor.stealthed) return;
  actor.stealthed = false;
  actor.stealthTimer = 0;
  if (actor.animState === 'stealth') {
    actor.animState = 'move';
    actor.frameIndex = 0;
    actor.frameTimer = 0;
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
