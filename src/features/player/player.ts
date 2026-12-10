import animationsData from './animations.json';
import playerStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type {
  AnimationClipMeta,
  FacingDirection,
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  PlayerActionState,
  ProjectileKind,
  TargetSnapshot,
} from '../../shared/types';

export interface PlayerSnapshot {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  x: number;
  y: number;
  groundY: number;
  facing: FacingDirection;
  state: PlayerActionState;
  frameIndex: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  reloadTotal: number;
  usesAmmo: boolean;
  spriteScale: number;
  muzzleFlashTimer: number;
  recoilOffsetX: number;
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
  readonly id: string;
  readonly heroClass: HeroClass = 'archer';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private groundY: number;
  private spawnX: number;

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
  private shield = 0;
  private maxShield = playerStats.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = playerStats.expBase ?? 100;
  private expMultiplier = 1;
  private autoFire = true;
  private paused = false;
  private isFocusedHero = true;
  private lockedFrame: number | null = null;
  private enemyTargets: TargetSnapshot[] = [];
  private bossTargets: TargetSnapshot[] = [];
  private activeTargets: TargetSnapshot[] = [];

  private personalPassives: Record<PersonalPassiveId, number> = {
    damage: 0,
    speed: 0,
    reloading: 0,
    ammo: 0,
  };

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

  constructor(
    bus: EventBus,
    _stageWidth: number,
    groundY: number,
    spawnX: number,
    id = 'main_archer_1',
    slotId: HeroSlotId = 'ground_0',
    managedBySquad = false
  ) {
    this.id = id;
    this.slotId = slotId;
    this.bus = bus;
    this.groundY = groundY;
    this.spawnX = spawnX;
    this.x = spawnX;
    this.y = groundY;
    this.manualAimX = spawnX - 420;
    this.manualAimY = groundY - 24;

    this.bindEvents(managedBySquad);
    this.emitStateChanged();
  }

  private bindEvents(managedBySquad: boolean): void {
    this.unsubscribers.push(
      this.bus.on('input:aim', ({ x, y }) => {
        this.manualAimX = Math.min(this.x - 45, x);
        this.manualAimY = y;
      }),
      this.bus.on('input:jump', () => {
        if (this.isFocusedHero) this.tryJump();
      }),
      this.bus.on('input:action', ({ action, heroId }) => {
        if (heroId && heroId !== this.id) return;
        if (!heroId && !this.isFocusedHero) return;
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
        if (!this.isFocusedHero) return;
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
        this.enemyTargets = targets;
        this.activeTargets = [...this.enemyTargets, ...this.bossTargets];
      }),
      this.bus.on('level:bosses_updated', ({ targets }) => {
        this.bossTargets = targets;
        this.activeTargets = [...this.enemyTargets, ...this.bossTargets];
      }),
      this.bus.on('level:target_defeated', ({ score, killerId }) => {
        if (killerId !== this.id) return;
        const baseExp = Math.ceil(score / 10);
        this.gainExp(Math.ceil(baseExp * this.expMultiplier));
      })
    );

    if (!managedBySquad) {
      this.unsubscribers.push(
        this.bus.on('level:target_attacked_player', ({ damage }) => {
          this.takeDamage(damage);
        })
      );
    }
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  setFocused(focused: boolean): void {
    this.isFocusedHero = focused;
    if (focused) this.emitStateChanged();
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    this.slotId = slotId;
    this.spawnX = x;
    this.groundY = y;
    this.x = x;
    if (this.vy === 0) {
      this.y = y;
    }
  }

  setExpMultiplier(multiplier: number): void {
    this.expMultiplier = Math.max(1, multiplier);
  }

  upgradePersonalPassive(passiveId: PersonalPassiveId): boolean {
    if (passiveId === 'reloading' || passiveId === 'ammo') return false;
    this.personalPassives[passiveId]++;
    this.emitStateChanged();
    return true;
  }

  applyPhaseHeal(fraction: number): void {
    if (this.hp <= 0 || fraction <= 0) return;
    const healAmount = Math.max(1, Math.round(this.maxHp * fraction));
    this.hp = Math.min(this.maxHp, this.hp + healAmount);
    this.emitStateChanged();
  }

  applyPhaseShield(fraction: number): void {
    if (this.hp <= 0 || fraction <= 0) return;
    const shieldAdd = Math.max(1, Math.round(this.maxHp * fraction));
    this.shield = Math.min(this.maxShield, this.shield + shieldAdd);
    this.emitStateChanged();
  }

  isAlive(): boolean {
    return this.hp > 0;
  }

  getSummary(): HeroSummary {
    return {
      id: this.id,
      heroClass: this.heroClass,
      slotId: this.slotId,
      x: this.x,
      y: this.groundY,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      maxShield: this.maxShield,
      level: this.level,
      exp: this.exp,
      expToNextLevel: this.expToNextLevel,
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
      reloadTotal: 0,
      usesAmmo: false,
      personalPassives: { ...this.personalPassives },
      state: this.state,
      cooldowns: { ...this.cooldowns },
    };
  }

  getSnapshot(): PlayerSnapshot {
    return {
      id: this.id,
      heroClass: this.heroClass,
      slotId: this.slotId,
      x: this.x,
      y: this.y,
      groundY: this.groundY,
      facing: this.facing,
      state: this.state,
      frameIndex: this.frameIndex,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      maxShield: this.maxShield,
      level: this.level,
      exp: this.exp,
      expToNextLevel: this.expToNextLevel,
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
      reloadTotal: 0,
      usesAmmo: false,
      spriteScale: playerStats.spriteScale,
      muzzleFlashTimer: this.muzzleFlashTimer,
      recoilOffsetX: 0,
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

    const hasTarget = this.selectAutoTarget() !== null;
    const canAutoAct = this.autoFire || !this.isFocusedHero;
    if (
      canAutoAct &&
      this.state === 'idle' &&
      this.hp > 0 &&
      this.y >= this.groundY &&
      hasTarget
    ) {
      const autoSkills: readonly PlayerActionState[] = [
        'skill_ice_pierce',
        'skill_ice_rain',
        'skill_fire_phoenix',
        'skill_wind_volley',
        'skill_light_beam',
      ];
      const readySkills = autoSkills.filter((skill) => (this.cooldowns[skill] ?? 0) <= 0);
      if (readySkills.length > 0) {
        const chosen = readySkills[Math.floor(Math.random() * readySkills.length)];
        this.pendingAimMode = 'auto';
        this.triggerAction(chosen);
      } else if (this.cooldowns.shoot <= 0) {
        this.pendingAimMode = 'auto';
        this.triggerAction('shoot');
      }
    }

    this.advanceAnimation(dt);
  }

  private selectAutoTarget(): TargetSnapshot | null {
    const aliveInRange = this.activeTargets.filter((t) => t.alive && t.x < this.x - 42);
    if (aliveInRange.length === 0) return null;

    if (this.slotId === 'tower') {
      const flying = aliveInRange
        .filter((t) => t.hoverHeight > 20 || t.kind === 'bird')
        .sort((a, b) => b.x - a.x);
      if (flying.length > 0) return flying[0];
    }

    aliveInRange.sort((a, b) => b.x - a.x);
    return aliveInRange[0];
  }

  private tryJump(): void {
    if (this.state === 'death' || this.hp <= 0) return;
    if (this.y < this.groundY) return;
    if (ATTACK_STATES.has(this.state)) return;
    this.vy = -playerStats.jumpVelocity;
    this.y -= 1;
    this.enterState('jump');
  }

  takeDamage(damage: number): void {
    if (this.state === 'death' || this.hp <= 0 || damage <= 0) return;
    let remaining = damage;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }

    if (this.hp <= 0) {
      this.enterState('death', true);
      this.bus.emit('player:died', { heroId: this.id });
    } else if (remaining > 0 && !ATTACK_STATES.has(this.state)) {
      this.enterState('hurt', true);
    }
    this.emitStateChanged();
  }

  private gainExp(amount: number): void {
    if (amount <= 0) return;
    this.exp += amount;
    const growthPercent = playerStats.expGrowthPercent ?? 10;
    let leveledUp = false;
    while (this.exp >= this.expToNextLevel) {
      this.exp -= this.expToNextLevel;
      this.level++;
      this.expToNextLevel = Math.round(this.expToNextLevel * (1 + growthPercent / 100));
      leveledUp = true;
    }
    if (leveledUp) {
      this.bus.emit('player:leveled_up', {
        id: this.id,
        level: this.level,
        exp: this.exp,
        expToNextLevel: this.expToNextLevel,
      });
    }
    this.emitStateChanged();
  }

  resetProgress(): void {
    this.level = 1;
    this.exp = 0;
    this.expToNextLevel = playerStats.expBase ?? 100;
    this.shield = 0;
    this.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 };
    this.revive();
  }

  revive(): void {
    this.hp = this.maxHp;
    this.x = this.spawnX;
    this.y = this.groundY;
    this.vy = 0;
    this.lockedFrame = null;
    this.enterState('idle', true);
    this.bus.emit('player:revived', { heroId: this.id });
    this.emitStateChanged();
  }

  triggerAction(action: PlayerActionState): void {
    if (action === 'death') {
      this.hp = 0;
      this.enterState('death', true);
      this.bus.emit('player:died', { heroId: this.id });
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
    if (!skillConfig) return;

    const cd = this.cooldowns[action] ?? 0;
    if (cd > 0 && !this.paused) return;
    const speedMult = 1 + 0.05 * this.personalPassives.speed;
    this.cooldowns[action] = skillConfig.cooldown / speedMult;
    this.bus.emit('player:bow_draw', { action });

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
    const speedMult = ATTACK_STATES.has(this.state) ? 1 + 0.05 * this.personalPassives.speed : 1;
    const frameDuration = 1 / (clip.fps * speedMult);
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
      playerStats.skills as Record<
        string,
        { projectileType: ProjectileKind; damage: number; damagePercent?: number }
      >
    )[this.state];
    if (!skillConfig) return;

    const baseDamage =
      typeof skillConfig.damagePercent === 'number'
        ? (playerStats.baseDamage * skillConfig.damagePercent) / 100
        : skillConfig.damage;
    const damageMult = 1 + 0.05 * this.personalPassives.damage;
    const scaledDamage = Math.max(1, Math.round(baseDamage * damageMult));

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
      const target = this.selectAutoTarget();
      if (target) {
        aimX = target.x;
        aimY =
          target.y -
          target.hoverHeight -
          target.hitboxOffsetY -
          target.hitboxHeight * 0.5;
      }
    }

    const clampedAimX = Math.min(spawnX - 36, aimX);
    const angle = Math.atan2(aimY - spawnY, clampedAimX - spawnX);

    this.bus.emit('player:projectile_spawned', {
      attackerId: this.id,
      projectileType: skillConfig.projectileType,
      x: spawnX,
      y: spawnY,
      direction: this.facing,
      angle,
      aimX: clampedAimX,
      aimY,
      damage: scaledDamage,
      groundY: this.groundY,
    });
  }

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    return (
      (animationsData.animations as Record<string, AnimationClipMeta>)[state] ??
      animationsData.animations.idle
    );
  }

  private emitStateChanged(): void {
    if (!this.isFocusedHero) return;
    const clip = this.getClipMeta(this.state);
    this.bus.emit('player:state_changed', {
      id: this.id,
      heroClass: this.heroClass,
      state: this.state,
      frameIndex: this.frameIndex,
      totalFrames: clip.frames.length,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      maxShield: this.maxShield,
      level: this.level,
      exp: this.exp,
      expToNextLevel: this.expToNextLevel,
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
      cooldowns: { ...this.cooldowns },
    });
  }
}
