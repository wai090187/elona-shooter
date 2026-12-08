import animationsData from './animations.json';
import playerStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type {
  AnimationClipMeta,
  FacingDirection,
  PlayerActionState,
  ProjectileKind,
  TargetSnapshot,
} from '../../shared/types';

export interface PlayerSnapshot {
  x: number;
  y: number;
  groundY: number;
  facing: FacingDirection;
  state: PlayerActionState;
  frameIndex: number;
  hp: number;
  maxHp: number;
  spriteScale: number;
  muzzleFlashTimer: number;
  autoFire: boolean;
  aimX: number;
  aimY: number;
}

const ATTACK_STATES = new Set<PlayerActionState>([
  'quick_shot',
  'shoot',
  'skill_ice_pierce',
  'skill_ice_rain',
  'skill_fire_phoenix',
  'skill_wind_volley',
  'skill_light_beam',
]);

export class ArcherPlayer {
  private readonly bus: EventBus;
  private readonly groundY: number;
  private readonly spawnX: number;

  private x: number;
  private y: number;
  private vy = 0;
  private facing: FacingDirection = playerStats.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;
  private muzzleFlashTimer = 0;

  private hp: number = playerStats.maxHp;
  private readonly maxHp: number = playerStats.maxHp;
  private autoFire = true;
  private paused = false;
  private lockedFrame: number | null = null;
  private activeTargets: TargetSnapshot[] = [];

  private manualAimX: number;
  private manualAimY: number;
  private pendingAimMode: 'manual' | 'auto' = 'manual';

  private readonly cooldowns: Record<string, number> = {
    quick_shot: 0,
    shoot: 0,
    skill_ice_pierce: 0,
    skill_ice_rain: 0,
    skill_fire_phoenix: 0,
    skill_wind_volley: 0,
    skill_light_beam: 0,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, _stageWidth: number, groundY: number, spawnX: number) {
    this.bus = bus;
    this.groundY = groundY;
    this.spawnX = spawnX;
    this.x = spawnX;
    this.y = groundY;
    this.manualAimX = spawnX - 420;
    this.manualAimY = groundY - 24;

    this.bindEvents();
    this.emitStateChanged();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('input:aim', ({ x, y }) => {
        // Keep aim forward-left into the corridor
        this.manualAimX = Math.min(this.x - 45, x);
        this.manualAimY = y;
      }),
      this.bus.on('input:jump', () => this.tryJump()),
      this.bus.on('input:action', ({ action }) => {
        this.pendingAimMode = 'manual';
        this.triggerAction(action);
      }),
      this.bus.on('input:revive', () => this.revive()),
      this.bus.on('input:toggle_auto_fire', ({ enabled }) => {
        this.autoFire = enabled;
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
        if (!paused) this.lockedFrame = null;
      }),
      this.bus.on('input:select_preview_clip', ({ clip, frameIndex }) => {
        if (clip === 'death') {
          this.hp = 0;
        } else if (this.hp <= 0) {
          this.hp = this.maxHp;
        }
        this.enterState(clip, true);
        if (typeof frameIndex === 'number') {
          const clipMeta = this.getClipMeta(clip);
          this.frameIndex = Math.max(0, Math.min(frameIndex, clipMeta.frames.length - 1));
          this.lockedFrame = this.frameIndex;
          this.emitStateChanged();
        } else {
          this.lockedFrame = null;
        }
      }),
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.activeTargets = targets;
      }),
      this.bus.on('level:target_attacked_player', ({ damage }) => {
        this.takeDamage(damage);
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getSnapshot(): PlayerSnapshot {
    return {
      x: this.x,
      y: this.y,
      groundY: this.groundY,
      facing: this.facing,
      state: this.state,
      frameIndex: this.frameIndex,
      hp: this.hp,
      maxHp: this.maxHp,
      spriteScale: playerStats.spriteScale,
      muzzleFlashTimer: this.muzzleFlashTimer,
      autoFire: this.autoFire,
      aimX: this.manualAimX,
      aimY: this.manualAimY,
    };
  }

  update(dt: number): void {
    if (this.paused) return;

    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) {
        this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }

    // Archer stays stationary at the middle-right post during gameplay; vertical jump still settles cleanly
    if (this.y < this.groundY || this.vy < 0) {
      this.vy += playerStats.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.vy = 0;
        if (this.state === 'jump') {
          this.enterState('idle');
        }
      }
    }

    // Auto-fire toward the nearest advancing target across the wide corridor
    if (
      this.autoFire &&
      this.state === 'idle' &&
      this.hp > 0 &&
      this.y >= this.groundY &&
      this.cooldowns.shoot <= 0 &&
      this.activeTargets.some((t) => t.alive && t.x < this.x - 45)
    ) {
      this.pendingAimMode = 'auto';
      this.triggerAction('shoot');
    }

    this.advanceAnimation(dt);
  }

  private tryJump(): void {
    if (this.state === 'death' || this.hp <= 0) return;
    if (this.y < this.groundY) return;
    if (ATTACK_STATES.has(this.state)) return;
    this.vy = -playerStats.jumpVelocity;
    this.y -= 1;
    this.enterState('jump');
  }

  private takeDamage(damage: number): void {
    if (this.state === 'death' || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.enterState('death', true);
      this.bus.emit('player:died', {});
    } else if (!ATTACK_STATES.has(this.state)) {
      this.enterState('hurt', true);
    }
    this.emitStateChanged();
  }

  revive(): void {
    this.hp = this.maxHp;
    this.x = this.spawnX;
    this.y = this.groundY;
    this.vy = 0;
    this.lockedFrame = null;
    this.enterState('idle', true);
    this.bus.emit('player:revived', {});
    this.emitStateChanged();
  }

  triggerAction(action: PlayerActionState): void {
    if (action === 'death') {
      this.hp = 0;
      this.enterState('death', true);
      this.bus.emit('player:died', {});
      this.emitStateChanged();
      return;
    }

    if (this.hp <= 0) {
      this.revive();
    }

    if (action === 'jump') {
      this.tryJump();
      return;
    }

    const skillConfig = (playerStats.skills as Record<string, { cooldown: number }>)[action];
    if (skillConfig) {
      const cd = this.cooldowns[action] ?? 0;
      if (cd > 0 && !this.paused) return;
      this.cooldowns[action] = skillConfig.cooldown;
      this.bus.emit('player:bow_draw', { action });
    }

    this.lockedFrame = null;
    this.enterState(action, true);
  }

  private enterState(next: PlayerActionState, force = false): void {
    if (!force && this.state === next) return;
    this.state = next;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.releaseFiredForClip = false;
    this.emitStateChanged();
  }

  private advanceAnimation(dt: number): void {
    if (this.lockedFrame !== null) return;

    const clip = this.getClipMeta(this.state);
    const frameDuration = 1 / clip.fps;
    this.frameTimer += dt;

    if (
      !this.releaseFiredForClip &&
      typeof clip.releaseFrame === 'number' &&
      this.frameIndex >= clip.releaseFrame
    ) {
      this.releaseFiredForClip = true;
      this.spawnProjectileForCurrentState(clip);
    }

    while (this.frameTimer >= frameDuration) {
      this.frameTimer -= frameDuration;
      if (this.frameIndex + 1 < clip.frames.length) {
        this.frameIndex++;
        if (
          !this.releaseFiredForClip &&
          typeof clip.releaseFrame === 'number' &&
          this.frameIndex >= clip.releaseFrame
        ) {
          this.releaseFiredForClip = true;
          this.spawnProjectileForCurrentState(clip);
        }
        this.emitStateChanged();
      } else if (clip.loop) {
        this.frameIndex = 0;
        this.emitStateChanged();
      } else if (this.state === 'death') {
        this.frameIndex = clip.frames.length - 1;
        break;
      } else {
        this.enterState('idle', true);
        break;
      }
    }
  }

  private spawnProjectileForCurrentState(clip: AnimationClipMeta): void {
    const skillConfig = (
      playerStats.skills as Record<string, { projectileType: ProjectileKind; damage: number }>
    )[this.state];
    if (!skillConfig) return;

    const offset = clip.muzzleOffset ?? { x: 48, y: -58 };
    const scale = playerStats.spriteScale;
    const spawnX = this.x + this.facing * offset.x * scale;
    const spawnY = this.y + offset.y * scale;

    if (skillConfig.projectileType === 'arrow') {
      this.muzzleFlashTimer = 0.09;
    }

    let aimX = this.manualAimX;
    let aimY = this.manualAimY;

    if (this.pendingAimMode === 'auto') {
      const aliveTargets = this.activeTargets
        .filter((t) => t.alive && t.x < this.x - 40)
        .sort((a, b) => b.x - a.x);
      if (aliveTargets.length > 0) {
        const target = aliveTargets[0];
        aimX = target.x;
        aimY =
          target.y -
          target.hoverHeight -
          target.hitboxOffsetY -
          target.hitboxHeight * 0.5;
      }
    }

    // Clamp aim to the left corridor
    const clampedAimX = Math.min(spawnX - 36, aimX);
    const angle = Math.atan2(aimY - spawnY, clampedAimX - spawnX);

    this.bus.emit('player:projectile_spawned', {
      projectileType: skillConfig.projectileType,
      x: spawnX,
      y: spawnY,
      direction: this.facing,
      angle,
      aimX: clampedAimX,
      aimY,
      damage: skillConfig.damage,
      groundY: this.groundY,
    });
  }

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    return (animationsData.animations as Record<PlayerActionState, AnimationClipMeta>)[state];
  }

  private emitStateChanged(): void {
    const clip = this.getClipMeta(this.state);
    this.bus.emit('player:state_changed', {
      state: this.state,
      frameIndex: this.frameIndex,
      totalFrames: clip.frames.length,
      hp: this.hp,
      maxHp: this.maxHp,
      cooldowns: { ...this.cooldowns },
    });
  }
}
