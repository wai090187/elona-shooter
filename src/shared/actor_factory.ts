import type {
  EnemyAnimClip,
  EnemyAnimState,
  EnemyKind,
  EnemyStats,
  TargetSnapshot,
} from './types';

export function computeUnitScore(maxHp: number, damage: number): number {
  return maxHp + damage * 10;
}

export interface EnemyActor {
  readonly id: number;
  readonly kind: EnemyKind;
  x: number;
  y: number;
  hoverHeight: number;
  readonly baseHoverHeight: number;
  readonly hitboxOffsetY: number;
  readonly hitboxHeight: number;
  readonly weakSpotType: 'head' | 'center' | 'front';
  readonly weakSpotOffsetX: number;
  readonly weakSpotOffsetY: number;
  readonly weakSpotRadius: number;
  hp: number;
  readonly maxHp: number;
  readonly speed: number;
  readonly damage: number;
  readonly score: number;
  readonly attackInterval: number;
  readonly radius: number;
  readonly spriteScale: number;
  readonly stopDistance: number;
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
  update: (
    dt: number,
    barricadeStopX: number,
    onAttackPlayer: (damage: number, actor: EnemyActor) => void,
    onSpawnProjectile?: (actor: EnemyActor) => void,
    onBurnTick?: (actor: EnemyActor, damage: number, killerId?: string) => void
  ) => void;
  takeHit: (damage: number) => boolean;
  applyKnockback: (dx: number) => void;
  applyBurn: (dps: number, duration: number, attackerId?: string) => void;
}

export function toTargetSnapshot(actor: EnemyActor): TargetSnapshot {
  return {
    id: actor.id,
    kind: actor.kind,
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
    animState: actor.animState,
    frameIndex: actor.frameIndex,
    spriteScale: actor.spriteScale,
    hitFlashTimer: actor.hitFlashTimer,
  };
}

export function createEnemyActorFromData(
  id: number,
  x: number,
  y: number,
  stats: EnemyStats,
  clips: Partial<Record<EnemyAnimState, EnemyAnimClip>>
): EnemyActor {
  const baseHoverHeight = stats.hoverHeight ?? 0;
  const rangeJitter = stats.attackRangeX ? ((id * 37) % 90) - 45 : 0;
  const stopDistance = stats.attackRangeX ? stats.attackRangeX + rangeJitter : Infinity;

  const actor: EnemyActor = {
    id,
    kind: stats.id,
    x,
    y,
    hoverHeight: baseHoverHeight,
    baseHoverHeight,
    hitboxOffsetY: stats.hitboxOffsetY ?? 20,
    hitboxHeight: stats.hitboxHeight ?? 8,
    weakSpotType: stats.weakSpotType ?? 'front',
    weakSpotOffsetX: stats.weakSpotOffsetX ?? 12,
    weakSpotOffsetY: stats.weakSpotOffsetY ?? 20,
    weakSpotRadius: stats.weakSpotRadius ?? 10,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    speed: stats.speed,
    damage: stats.damage,
    score: computeUnitScore(stats.maxHp, stats.damage),
    attackInterval: stats.attackInterval,
    radius: stats.radius,
    spriteScale: stats.spriteScale,
    stopDistance,
    alive: true,
    dying: false,
    finished: false,
    animState: 'move',
    frameIndex: 0,
    frameTimer: 0,
    hitFlashTimer: 0,
    attackTimer: stats.attackRangeX ? stats.attackInterval * 0.55 : 0,
    releaseFired: false,
    burnDps: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    burnKillerId: undefined,
    update(
      dt: number,
      barricadeStopX: number,
      onAttackPlayer: (damage: number, actor: EnemyActor) => void,
      onSpawnProjectile?: (actor: EnemyActor) => void,
      onBurnTick?: (actor: EnemyActor, damage: number, killerId?: string) => void
    ) {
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

      if (actor.hitFlashTimer > 0) {
        actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
      }

      const effectiveStopX = Math.min(barricadeStopX, actor.stopDistance);
      const isRanged = Number.isFinite(actor.stopDistance);

      if (actor.x < effectiveStopX) {
        if (actor.animState !== 'attack') {
          actor.x += actor.speed * dt;
        }
        if (actor.animState === 'hurt' && actor.hitFlashTimer <= 0) {
          actor.animState = 'move';
          actor.frameIndex = 0;
          actor.frameTimer = 0;
        }
      } else {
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
    },
    takeHit(damage: number): boolean {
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
      actor.animState = 'hurt';
      actor.frameIndex = 0;
      actor.frameTimer = 0;
      return false;
    },
    applyKnockback(dx: number): void {
      if (!actor.alive || dx <= 0) return;
      actor.x = Math.max(-24, actor.x - dx);
      if (actor.animState === 'attack') {
        actor.animState = 'hurt';
        actor.frameIndex = 0;
        actor.frameTimer = 0;
      }
    },
    applyBurn(dps: number, duration: number, attackerId?: string): void {
      if (!actor.alive || dps <= 0 || duration <= 0) return;
      actor.burnDps = Math.max(actor.burnDps, dps);
      actor.burnTimer = Math.max(actor.burnTimer, duration);
      if (attackerId) actor.burnKillerId = attackerId;
    },
  };

  return actor;
}
