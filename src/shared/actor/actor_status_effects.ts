import type { ProjectileKind } from '../types';
import type { EnemyActor } from './actor_types';

export function applyEnemyActorKnockback(actor: EnemyActor, dx: number): void {
  if (!actor.alive || dx <= 0) return;
  const minX = Math.min(actor.x, 24);
  actor.x = Math.max(minX, actor.x - dx);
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
