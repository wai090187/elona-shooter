import gunnerAnimationsData from './gunner_animations.json';
import gunnerStats from './gunner_stats.json';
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
import type { PlayerSnapshot } from './player';

interface GunSkillStat {
  label: string;
  hotkey: string;
  cooldown: number;
  projectileType: ProjectileKind;
  damagePercent: number;
  damage: number;
  ammoCost?: number;
  pelletCount?: number;
  spreadRad?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  grenadeCount?: number;
  fuseSeconds?: number;
}

const ATTACK_STATES = new Set<PlayerActionState>([
  'shoot',
  'gun_pierce_recoil',
  'gun_bazooka',
  'gun_shotgun',
  'gun_flamethrower',
  'gun_grenade_trio',
]);

const AUTO_SKILL_POOL: readonly PlayerActionState[] = [
  'gun_pierce_recoil',
  'gun_bazooka',
  'gun_shotgun',
  'gun_flamethrower',
  'gun_grenade_trio',
];

export class GunnerPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'gunner';
  readonly usesAmmo = true;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private groundY: number;
  private spawnX: number;

  private x: number;
  private y: number;
  private facing: FacingDirection = gunnerStats.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;
  private muzzleFlashTimer = 0;
  private recoilOffsetX = 0;

  private hp: number = gunnerStats.maxHp;
  private readonly maxHp: number = gunnerStats.maxHp;
  private shield = 0;
  private maxShield = gunnerStats.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = gunnerStats.expBase ?? 100;
  private expMultiplier = 1;

  private ammo: number = gunnerStats.magSize;
  private reloadRemaining = 0;
  private reloadTotal: number = gunnerStats.reloadTime;

  private autoFire = true;
  private paused = false;
  private isFocusedHero = false;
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
    shoot: 0,
    gun_pierce_recoil: 0,
    gun_bazooka: 0,
    gun_shotgun: 0,
    gun_flamethrower: 0,
    gun_grenade_trio: 0,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(
    bus: EventBus,
    _stageWidth: number,
    groundY: number,
    spawnX: number,
    id = 'main_gunner_1',
    slotId: HeroSlotId = 'ground_1'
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

    this.bindEvents();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('input:aim', ({ x, y }) => {
        this.manualAimX = Math.min(this.x - 45, x);
        this.manualAimY = y;
      }),
      this.bus.on('input:action', ({ action, heroId }) => {
        if (heroId && heroId !== this.id) return;
        if (!heroId && !this.isFocusedHero) return;
        this.triggerAction(action, 'manual');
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
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getMaxAmmo(): number {
    return Math.round(gunnerStats.magSize * (1 + 0.1 * this.personalPassives.ammo));
  }

  getReloadDuration(): number {
    return gunnerStats.reloadTime / (1 + 0.1 * this.personalPassives.reloading);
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
    this.y = y;
  }

  setExpMultiplier(multiplier: number): void {
    this.expMultiplier = Math.max(1, multiplier);
  }

  upgradePersonalPassive(passiveId: PersonalPassiveId): boolean {
    const prevMaxAmmo = this.getMaxAmmo();
    this.personalPassives[passiveId]++;
    if (passiveId === 'ammo') {
      const nextMaxAmmo = this.getMaxAmmo();
      this.ammo += Math.max(0, nextMaxAmmo - prevMaxAmmo);
    }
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
      ammo: this.ammo,
      maxAmmo: this.getMaxAmmo(),
      reloadRemaining: this.reloadRemaining,
      reloadTotal: this.getReloadDuration(),
      usesAmmo: true,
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
      ammo: this.ammo,
      maxAmmo: this.getMaxAmmo(),
      reloadRemaining: this.reloadRemaining,
      reloadTotal: this.getReloadDuration(),
      usesAmmo: true,
      spriteScale: gunnerStats.spriteScale,
      muzzleFlashTimer: this.muzzleFlashTimer,
      recoilOffsetX: this.recoilOffsetX,
      autoFire: this.autoFire,
      aimX: this.manualAimX,
      aimY: this.manualAimY,
    };
  }

  private selectAutoTarget(): TargetSnapshot | null {
    const aliveInRange = this.activeTargets.filter((t) => t.alive && t.x < this.x - 36);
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

  private pickRandomReadySkill(): PlayerActionState | null {
    const skills = gunnerStats.skills as Record<string, GunSkillStat>;
    const ready = AUTO_SKILL_POOL.filter((skill) => {
      if ((this.cooldowns[skill] ?? 0) > 0) return false;
      const cfg = skills[skill];
      if (cfg?.ammoCost && this.ammo < cfg.ammoCost) return false;
      return true;
    });
    if (ready.length === 0) return null;
    return ready[Math.floor(Math.random() * ready.length)];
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

    if (this.recoilOffsetX > 0) {
      this.recoilOffsetX = Math.max(0, this.recoilOffsetX - 42 * dt);
    }

    if (this.reloadRemaining > 0) {
      this.reloadRemaining = Math.max(0, this.reloadRemaining - dt);
      if (this.reloadRemaining <= 0) {
        this.ammo = this.getMaxAmmo();
        if (this.state === 'reload') {
          this.enterState('idle', true);
        } else {
          this.emitStateChanged();
        }
      } else if (this.state === 'idle') {
        this.enterState('reload', true);
      }
    }

    const canAutoAct = this.autoFire || !this.isFocusedHero;
    const isReadyToAct =
      this.state === 'idle' || (this.state === 'shoot' && this.releaseFiredForClip);

    if (
      canAutoAct &&
      this.hp > 0 &&
      this.reloadRemaining <= 0 &&
      isReadyToAct &&
      this.selectAutoTarget() !== null
    ) {
      const randomSkill = this.state === 'idle' ? this.pickRandomReadySkill() : null;
      if (randomSkill) {
        this.triggerAction(randomSkill, 'auto');
      } else if (this.cooldowns.shoot <= 0) {
        this.triggerAction('shoot', 'auto');
      }
    }

    this.advanceAnimation(dt);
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
    } else if (remaining > 0 && !ATTACK_STATES.has(this.state) && this.state !== 'reload') {
      this.enterState('hurt', true);
    }
    this.emitStateChanged();
  }

  private gainExp(amount: number): void {
    if (amount <= 0) return;
    this.exp += amount;
    const growthPercent = gunnerStats.expGrowthPercent ?? 10;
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
    this.expToNextLevel = gunnerStats.expBase ?? 100;
    this.shield = 0;
    this.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 };
    this.revive();
  }

  revive(): void {
    this.hp = this.maxHp;
    this.x = this.spawnX;
    this.y = this.groundY;
    this.ammo = this.getMaxAmmo();
    this.reloadRemaining = 0;
    this.recoilOffsetX = 0;
    this.lockedFrame = null;
    this.enterState('idle', true);
    this.bus.emit('player:revived', { heroId: this.id });
    this.emitStateChanged();
  }

  triggerAction(action: PlayerActionState, aimMode: 'manual' | 'auto' = 'manual'): void {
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

    const skills = gunnerStats.skills as Record<string, GunSkillStat>;
    const skillConfig = skills[action];
    if (!skillConfig) {
      if (action === 'hurt' || action === 'reload' || action === 'idle' || action === 'move') {
        this.enterState(action, true);
      }
      return;
    }

    const cd = this.cooldowns[action] ?? 0;
    if (cd > 0 && !this.paused) return;

    if (skillConfig.ammoCost && skillConfig.ammoCost > 0) {
      if (this.reloadRemaining > 0) return;
      if (this.ammo < skillConfig.ammoCost) {
        this.startReload();
        return;
      }
      this.ammo -= skillConfig.ammoCost;
      if (this.ammo <= 0) {
        this.startReload();
      }
    }

    const speedMult = 1 + 0.05 * this.personalPassives.speed;
    this.cooldowns[action] = skillConfig.cooldown / speedMult;
    this.pendingAimMode = aimMode;
    this.lockedFrame = null;
    this.enterState(action, true);
  }

  private startReload(): void {
    if (this.reloadRemaining > 0) return;
    this.reloadTotal = this.getReloadDuration();
    this.reloadRemaining = this.reloadTotal;
    this.emitStateChanged();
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
      } else if (this.reloadRemaining > 0) {
        this.enterState('reload', true);
        break;
      } else {
        this.enterState('idle', true);
        break;
      }
    }
  }

  private spawnProjectileForCurrentState(clip: AnimationClipMeta): void {
    const skills = gunnerStats.skills as Record<string, GunSkillStat>;
    const skillConfig = skills[this.state];
    if (!skillConfig) return;

    this.muzzleFlashTimer = 0.08;
    if (this.state === 'gun_pierce_recoil') {
      this.recoilOffsetX = 16;
    } else if (this.state === 'gun_shotgun') {
      this.recoilOffsetX = 11;
    } else if (this.state === 'gun_bazooka') {
      this.recoilOffsetX = 13;
    } else if (this.state === 'shoot') {
      this.recoilOffsetX = 3;
    }

    this.fireSkillProjectiles(this.state, skillConfig, clip, this.pendingAimMode);
  }

  private fireSkillProjectiles(
    action: PlayerActionState,
    skillConfig: GunSkillStat,
    clip: AnimationClipMeta,
    aimMode: 'manual' | 'auto'
  ): void {
    const damageMult = 1 + 0.05 * this.personalPassives.damage;
    const baseDamage = (gunnerStats.baseDamage * skillConfig.damagePercent) / 100;
    const scaledDamage = Math.max(1, Math.round(baseDamage * damageMult));

    const offset = clip.muzzleOffset ?? { x: 64, y: -56 };
    const scale = gunnerStats.spriteScale;
    const spawnX = this.x + this.facing * offset.x * scale;
    const spawnY = this.y + offset.y * scale;

    let aimX = this.manualAimX;
    let aimY = this.manualAimY;
    if (aimMode === 'auto') {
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
    const baseAngle = Math.atan2(aimY - spawnY, clampedAimX - spawnX);

    if (action === 'gun_shotgun') {
      const pellets = skillConfig.pelletCount ?? 7;
      const spread = skillConfig.spreadRad ?? 0.48;
      for (let i = 0; i < pellets; i++) {
        const offsetAngle = pellets === 1 ? 0 : (i / (pellets - 1) - 0.5) * spread;
        const a = baseAngle + offsetAngle;
        this.bus.emit('player:projectile_spawned', {
          attackerId: this.id,
          projectileType: 'shotgun_pellet',
          x: spawnX,
          y: spawnY,
          direction: this.facing,
          angle: a,
          aimX: clampedAimX,
          aimY,
          damage: scaledDamage,
          groundY: this.groundY,
          knockbackX: skillConfig.knockbackX ?? 68,
        });
      }
      return;
    }

    if (action === 'gun_flamethrower') {
      const jets = 5;
      for (let i = 0; i < jets; i++) {
        const spreadOffset = (i - 2) * 0.09;
        this.bus.emit('player:projectile_spawned', {
          attackerId: this.id,
          projectileType: 'flamethrower_flame',
          x: spawnX - i * 8,
          y: spawnY,
          direction: this.facing,
          angle: baseAngle + spreadOffset,
          aimX: clampedAimX,
          aimY,
          damage: scaledDamage,
          groundY: this.groundY,
          dotDps: skillConfig.dotDps ?? 8,
          dotDuration: skillConfig.dotDuration ?? 3.0,
        });
      }
      return;
    }

    if (action === 'gun_grenade_trio') {
      const count = skillConfig.grenadeCount ?? 3;
      const offsets = [-62, 0, 62];
      for (let i = 0; i < count; i++) {
        const gx = Math.max(40, Math.min(this.x - 65, clampedAimX + (offsets[i] ?? 0)));
        const gy = Math.max(296, Math.min(502, aimY + (i - 1) * 14));
        this.bus.emit('player:projectile_spawned', {
          attackerId: this.id,
          projectileType: 'grenade',
          x: spawnX,
          y: spawnY - 8,
          direction: this.facing,
          angle: baseAngle,
          aimX: gx,
          aimY: gy,
          damage: scaledDamage,
          groundY: this.groundY,
          fuseSeconds: skillConfig.fuseSeconds ?? 1.0,
        });
      }
      return;
    }

    this.bus.emit('player:projectile_spawned', {
      attackerId: this.id,
      projectileType: skillConfig.projectileType,
      x: spawnX,
      y: spawnY,
      direction: this.facing,
      angle: baseAngle,
      aimX: clampedAimX,
      aimY,
      damage: scaledDamage,
      groundY: this.groundY,
    });
  }

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    return (
      (gunnerAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ??
      gunnerAnimationsData.animations.idle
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
      ammo: this.ammo,
      maxAmmo: this.getMaxAmmo(),
      reloadRemaining: this.reloadRemaining,
      cooldowns: { ...this.cooldowns },
    });
  }
}
