import { getRuntimeUnitStats, resolveMapScaledEnemyStats, runtimeConfig } from '../runtime_config';
import type {
  ArmorType,
  DamageType,
  EnemyAnimState,
  EnemyKind,
  ProjectileKind,
  TargetSnapshot,
} from '../types';

export function computeUnitScore(maxHp: number, damage: number): number {
  return maxHp + damage * 10;
}

export interface EnemyActor {
  readonly id: number;
  readonly kind: EnemyKind;
  armorType: ArmorType;
  damageType: DamageType; dodgeChancePercent?: number;
  x: number;
  y: number;
  hoverHeight: number;
  readonly baseHoverHeight: number;
  readonly hitboxOffsetY: number;
  readonly hitboxHeight: number;
  readonly weakSpotType: 'head' | 'center' | 'front';
  readonly weakSpotOffsetX: number;
  readonly weakSpotOffsetY: number;
  weakSpotRadius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  score: number;
  attackInterval: number;
  radius: number;
  spriteScale: number;
  stopDistance: number;
  alive: boolean;
  dying: boolean;
  finished: boolean;
  animState: EnemyAnimState;
  frameIndex: number;
  frameTimer: number;
  hitFlashTimer: number;
  attackTimer: number;
  releaseFired: boolean;
  burnDps: number;
  burnTimer: number;
  burnTickTimer: number;
  burnKillerId?: string;
  burnProjectileType?: ProjectileKind;
  slowPercent: number;
  slowTimer: number;
  freezeTimer: number;
  stunTimer: number;
  stealthed: boolean;
  stealthTimer: number;
  stealthCooldownTimer: number;
  stealthDuration: number;
  stealthCooldown: number;
  suicideBomb: boolean;
  leapDistance: number;
  leaping: boolean;
  leapStartX: number;
  leapTargetX: number;
  update: (
    dt: number,
    barricadeStopX: number,
    onAttackPlayer: (damage: number, actor: EnemyActor) => void,
    onSpawnProjectile?: (actor: EnemyActor) => void,
    onBurnTick?: (
      actor: EnemyActor,
      damage: number,
      killerId?: string,
      projectileType?: ProjectileKind
    ) => void,
    onSuicideExplode?: (actor: EnemyActor) => void,
    speedMultiplier?: number
  ) => void;
  takeHit: (damage: number) => boolean;
  applyKnockback: (dx: number) => void;
  applyBurn: (
    dps: number,
    duration: number,
    attackerId?: string,
    projectileType?: ProjectileKind
  ) => void;
  applySlow: (percent: number, duration: number) => void;
  applyFreeze: (duration: number) => void;
  applyStun: (duration: number) => void;
}

export function toTargetSnapshot(actor: EnemyActor): TargetSnapshot {
  return {
    id: actor.id,
    kind: actor.kind,
    armorType: actor.armorType, dodgeChancePercent: actor.dodgeChancePercent ?? 0,
    x: actor.x,
    y: actor.y,
    hoverHeight: actor.hoverHeight,
    hitboxOffsetY: actor.hitboxOffsetY,
    hitboxHeight: actor.hitboxHeight,
    weakSpotType: actor.weakSpotType,
    weakSpotOffsetX: actor.weakSpotOffsetX,
    weakSpotOffsetY: actor.weakSpotOffsetY,
    weakSpotRadius: actor.weakSpotRadius,
    radius: actor.radius,
    score: actor.score,
    hp: actor.hp,
    maxHp: actor.maxHp,
    alive: actor.alive,
    dying: actor.dying,
    burning: actor.burnTimer > 0 && actor.alive,
    slowed: actor.slowTimer > 0 && actor.alive,
    frozen: actor.freezeTimer > 0 && actor.alive,
    stunned: actor.stunTimer > 0 && actor.alive,
    stealthed: actor.stealthed && actor.alive,
    animState: actor.animState,
    frameIndex: actor.frameIndex,
    spriteScale: actor.spriteScale,
    hitFlashTimer: actor.hitFlashTimer,
  };
}

export function syncEnemyActorRuntimeStats(actor: EnemyActor, mapNumber = 1): void {
  const s = getRuntimeUnitStats(actor.kind);
  if (!s) return;
  const isBoss = actor.kind === 'slime_boss' || actor.kind === 'ghost_blade';
  const scaled = isBoss ? s : resolveMapScaledEnemyStats(s, mapNumber, runtimeConfig.scaling);
  const oldMax = actor.maxHp;
  actor.armorType = s.armorType;
  actor.damageType = s.damageType; actor.dodgeChancePercent = Math.max(0, Math.min(100, s.dodgeChancePercent ?? 0));
  actor.maxHp = scaled.maxHp;
  if (actor.alive && oldMax > 0) {
    actor.hp = Math.max(1, Math.min(scaled.maxHp, Math.round((actor.hp / oldMax) * scaled.maxHp)));
  }
  actor.speed = scaled.speed;
  actor.damage = scaled.damage;
  actor.score = computeUnitScore(scaled.maxHp, scaled.damage);
  actor.attackInterval = s.attackInterval;
  actor.radius = s.radius;
  actor.spriteScale = s.spriteScale;
  actor.weakSpotRadius = s.weakSpotRadius ?? actor.weakSpotRadius;
  actor.stealthDuration = s.stealthDuration ?? actor.stealthDuration;
  actor.stealthCooldown = s.stealthCooldown ?? actor.stealthCooldown;
  actor.suicideBomb = Boolean(s.suicideBomb);
  actor.leapDistance = s.leapDistance ?? actor.leapDistance;
}
