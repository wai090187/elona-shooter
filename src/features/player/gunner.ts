import gunnerAnimationsData from './gunner_animations.json';
import { computeArmorDamage } from '../../shared/damage_matrix';
import { runtimeConfig, type HeroSkillConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type {
  AnimationClipMeta,
  DamageType,
  FacingDirection,
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  PlayerActionState,
  TargetSnapshot,
} from '../../shared/types';
import type { PlayerSnapshot } from './player';
import { HeroBuffTracker } from './shared/hero_buffs';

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
  private readonly stageWidth: number;
  private groundY: number;
  private spawnX: number;

  private x: number;
  private y: number;
  private facing: FacingDirection = runtimeConfig.gunner.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;
  private muzzleFlashTimer = 0;
  private recoilOffsetX = 0;
  private hitFlashTimer = 0;

  private hp: number = runtimeConfig.gunner.maxHp;
  private maxHp: number = runtimeConfig.gunner.maxHp;
  private shield = 0;
  private maxShield = runtimeConfig.gunner.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = runtimeConfig.gunner.expBase ?? 100;
  private expMultiplier = 1;

  private ammo: number = runtimeConfig.gunner.magSize ?? 30;
  private reloadRemaining = 0;
  private reloadTotal: number = runtimeConfig.gunner.reloadTime ?? 4;
  private reviveRemaining = 0;
  private reviveTotal = 0;
  private readonly buffs = new HeroBuffTracker();

  private autoFire = true;
  private noCooldown = false;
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
  private readonly disabledSkills = new Set<string>();

  private unsubscribers: Array<() => void> = [];

  constructor(
    bus: EventBus,
    stageWidth: number,
    groundY: number,
    spawnX: number,
    id = 'main_gunner_1',
    slotId: HeroSlotId = 'ground_1'
  ) {
    this.id = id;
    this.slotId = slotId;
    this.bus = bus;
    this.stageWidth = stageWidth > 0 ? stageWidth : 1120;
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
        this.manualAimX = x;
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
      this.bus.on('input:toggle_no_cooldown', ({ enabled }) => {
        this.noCooldown = enabled;
        if (enabled && this.isFocusedHero) {
          for (const key of Object.keys(this.cooldowns)) {
            this.cooldowns[key] = 0;
          }
          this.emitStateChanged();
        }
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
      }),
      this.bus.on('settings:updated', () => {
        const nextMaxHp = Math.max(1, runtimeConfig.gunner.maxHp);
        if (this.maxHp !== nextMaxHp) {
          const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
          this.maxHp = nextMaxHp;
          this.maxShield = nextMaxHp;
          this.hp =
            this.hp <= 0 ? 0 : Math.min(nextMaxHp, Math.max(1, Math.round(nextMaxHp * ratio)));
          this.shield = Math.min(this.shield, nextMaxHp);
        }
        this.reloadTotal = this.getReloadDuration();
        this.ammo = Math.min(this.ammo, this.getMaxAmmo());
        if (this.level === 1 && this.exp === 0) {
          this.expToNextLevel = runtimeConfig.gunner.expBase ?? 100;
        }
        this.emitStateChanged();
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getMaxAmmo(): number {
    const ammoStep = (runtimeConfig.passives.personal.ammo.stepPercent ?? 10) / 100;
    return Math.round((runtimeConfig.gunner.magSize ?? 30) * (1 + ammoStep * this.personalPassives.ammo));
  }

  getReloadDuration(): number {
    const reloadStep = (runtimeConfig.passives.personal.reloading.stepPercent ?? 10) / 100;
    return (runtimeConfig.gunner.reloadTime ?? 4) / (1 + reloadStep * this.personalPassives.reloading);
  }

  setFocused(focused: boolean): void {
    this.isFocusedHero = focused;
    if (focused) {
      if (this.noCooldown) {
        for (const key of Object.keys(this.cooldowns)) {
          this.cooldowns[key] = 0;
        }
      }
      this.emitStateChanged();
    }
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

  setSkillEnabled(skillKey: string, enabled: boolean): void {
    if (skillKey === 'shoot') return;
    if (enabled) this.disabledSkills.delete(skillKey);
    else this.disabledSkills.add(skillKey);
    this.emitStateChanged();
  }

  isSkillEnabled(skillKey: string): boolean {
    const cfg = runtimeConfig.gunner.skills[skillKey];
    if (cfg && cfg.enabled === false) return false;
    return !this.disabledSkills.has(skillKey);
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

  applyFlatHeal(amount: number): number {
    if (this.hp <= 0 || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    this.emitStateChanged();
    return this.hp - before;
  }

  applyFlatShield(amount: number): number {
    if (this.hp <= 0 || amount <= 0) return 0;
    const before = this.shield;
    this.shield = Math.min(this.maxShield, this.shield + Math.round(amount));
    this.emitStateChanged();
    return this.shield - before;
  }

  applyTimedShield(amount: number, duration: number): number {
    if (this.hp <= 0 || amount <= 0 || duration <= 0) return 0;
    const { nextShield, added } = this.buffs.applyTimedShield(
      amount,
      duration,
      this.shield,
      this.maxShield
    );
    this.shield = nextShield;
    this.emitStateChanged();
    return added;
  }

  applyHealOverTime(healPerSec: number, duration: number): void {
    if (this.hp <= 0 || healPerSec <= 0 || duration <= 0) return;
    this.buffs.applyHealOverTime(healPerSec, duration);
    this.emitStateChanged();
  }

  applyDamageBuff(percent: number, duration: number): void {
    if (this.hp <= 0 || percent <= 0 || duration <= 0) return;
    this.buffs.applyDamageBuff(percent, duration);
    this.emitStateChanged();
  }

  isAlive(): boolean {
    return this.hp > 0;
  }

  getSummary(): HeroSummary {
    const buffFields = this.buffs.getFields();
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
      reviveRemaining: this.reviveRemaining,
      reviveTotal: this.reviveTotal,
      damageBuffPercent: buffFields.damageBuffPercent,
      damageBuffRemaining: buffFields.damageBuffRemaining,
      shieldBuffRemaining: buffFields.shieldBuffRemaining,
      healBuffRemaining: buffFields.healBuffRemaining,
      healBuffPerSec: buffFields.healBuffPerSec,
      activeVisualBuff: buffFields.activeVisualBuff,
      personalPassives: { ...this.personalPassives },
      state: this.state,
      cooldowns: { ...this.cooldowns },
      disabledSkills: Array.from(this.disabledSkills),
    };
  }

  getSnapshot(): PlayerSnapshot {
    const buffFields = this.buffs.getFields();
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
      reviveRemaining: this.reviveRemaining,
      reviveTotal: this.reviveTotal,
      spriteScale: runtimeConfig.gunner.spriteScale,
      muzzleFlashTimer: this.muzzleFlashTimer,
      recoilOffsetX: this.recoilOffsetX,
      hitFlashTimer: this.hitFlashTimer,
      damageBuffPercent: buffFields.damageBuffPercent,
      damageBuffRemaining: buffFields.damageBuffRemaining,
      shieldBuffRemaining: buffFields.shieldBuffRemaining,
      healBuffRemaining: buffFields.healBuffRemaining,
      healBuffPerSec: buffFields.healBuffPerSec,
      activeVisualBuff: buffFields.activeVisualBuff,
      buffVisualAge: buffFields.buffVisualAge,
      autoFire: this.autoFire,
      aimX: this.manualAimX,
      aimY: this.manualAimY,
    };
  }

  getNormalRange(): number {
    return Math.max(
      80,
      runtimeConfig.gunner.normalRange ?? Math.round(this.stageWidth * (2 / 3))
    );
  }

  private clampToNormalRange(targetX: number, targetY: number, originY: number): { x: number; y: number } {
    const maxRange = this.getNormalRange();
    const dx = targetX - this.x;
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxRange || dist <= 1e-6) {
      return { x: targetX, y: targetY };
    }
    const ratio = maxRange / dist;
    return {
      x: this.x + dx * ratio,
      y: originY + dy * ratio,
    };
  }

  private selectAutoTarget(maxRange?: number): TargetSnapshot | null {
    const originY = this.y - 30;
    const aliveInRange = this.activeTargets.filter((t) => {
      if (!t.alive || t.stealthed) return false;
      if (typeof maxRange === 'number') {
        const targetCenterY = t.y - t.hoverHeight - t.hitboxOffsetY - t.hitboxHeight * 0.5;
        if (Math.hypot(t.x - this.x, targetCenterY - originY) > maxRange) {
          return false;
        }
      }
      return true;
    });
    if (aliveInRange.length === 0) return null;

    if (this.slotId === 'tower') {
      const flying = aliveInRange
        .filter((t) => t.hoverHeight >= 60 || t.kind === 'bird' || t.kind === 'bird_big')
        .sort((a, b) => b.x - a.x);
      if (flying.length > 0) return flying[0];
    }

    aliveInRange.sort((a, b) => b.x - a.x);
    return aliveInRange[0];
  }

  private pickRandomReadySkill(): PlayerActionState | null {
    const skills = runtimeConfig.gunner.skills;
    const ready = AUTO_SKILL_POOL.filter((skill) => {
      if (!this.isSkillEnabled(skill)) return false;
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

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }

    const buffStep = this.buffs.update(dt, this.shield);
    this.shield = buffStep.nextShield;
    if (buffStep.healTickAmount > 0 && this.hp > 0) {
      const healed = this.applyFlatHeal(buffStep.healTickAmount);
      if (healed > 0) {
        this.bus.emit('monk:heal_tick', {
          heroId: this.id,
          x: this.x,
          y: this.groundY,
          amount: healed,
        });
      } else if (buffStep.stateDirty) {
        this.emitStateChanged();
      }
    } else if (buffStep.stateDirty) {
      this.emitStateChanged();
    }

    if (this.hp <= 0 && this.reviveRemaining > 0) {
      this.reviveRemaining = Math.max(0, this.reviveRemaining - dt);
      if (this.reviveRemaining <= 0) {
        this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50);
        return;
      }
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

    if (canAutoAct && this.hp > 0 && this.reloadRemaining <= 0 && isReadyToAct) {
      const randomSkill =
        this.state === 'idle' && this.selectAutoTarget() !== null
          ? this.pickRandomReadySkill()
          : null;
      if (randomSkill) {
        this.triggerAction(randomSkill, 'auto');
      } else if (
        this.cooldowns.shoot <= 0 &&
        this.selectAutoTarget(this.getNormalRange()) !== null
      ) {
        this.triggerAction('shoot', 'auto');
      }
    }

    this.advanceAnimation(dt);
  }

  takeDamage(
    damage: number,
    damageType: DamageType = 'slash'
  ): { mitigatedDamage: number; shieldAbsorbed: number; hpDamage: number } {
    if (this.state === 'death' || this.hp <= 0 || damage <= 0) {
      return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0 };
    }
    const mitigatedDamage = computeArmorDamage(damage, damageType, runtimeConfig.gunner.armorType);
    let remaining = mitigatedDamage;
    let shieldAbsorbed = 0;
    if (this.shield > 0) {
      shieldAbsorbed = Math.min(this.shield, remaining);
      this.shield -= shieldAbsorbed;
      remaining -= shieldAbsorbed;
      this.buffs.absorbShieldDamage(shieldAbsorbed, this.shield);
    }
    let hpDamage = 0;
    if (remaining > 0) {
      const prevHp = this.hp;
      this.hp = Math.max(0, this.hp - remaining);
      hpDamage = prevHp - this.hp;
    }

    if (this.hp <= 0) {
      this.shield = 0;
      this.buffs.reset();
      this.reviveTotal = Math.max(0.5, runtimeConfig.progression.heroReviveSeconds ?? 10);
      this.reviveRemaining = this.reviveTotal;
      this.enterState('death', true);
      this.bus.emit('player:died', { heroId: this.id });
    } else if (remaining > 0) {
      this.hitFlashTimer = 0.14;
    }
    this.emitStateChanged();
    return { mitigatedDamage, shieldAbsorbed, hpDamage };
  }

  private gainExp(amount: number): void {
    if (amount <= 0) return;
    this.exp += amount;
    const growthPercent = runtimeConfig.gunner.expGrowthPercent ?? 10;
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
        x: this.x,
        y: this.y,
      });
    }
    this.emitStateChanged();
  }

  resetProgress(): void {
    this.level = 1;
    this.exp = 0;
    this.expToNextLevel = runtimeConfig.gunner.expBase ?? 100;
    this.shield = 0;
    this.buffs.reset();
    this.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 };
    this.revive();
  }

  revive(hpPercent = 100): void {
    const pct = Math.max(1, Math.min(100, hpPercent));
    this.hp = pct >= 100 ? this.maxHp : Math.max(1, Math.round((this.maxHp * pct) / 100));
    this.shield = 0;
    this.reviveRemaining = 0;
    this.reviveTotal = 0;
    this.buffs.reset();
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
      this.reviveTotal = Math.max(0.5, runtimeConfig.progression.heroReviveSeconds ?? 10);
      this.reviveRemaining = this.reviveTotal;
      this.enterState('death', true);
      this.bus.emit('player:died', { heroId: this.id });
      this.emitStateChanged();
      return;
    }
    if (this.hp <= 0) {
      return;
    }

    const skills = runtimeConfig.gunner.skills;
    const skillConfig = skills[action];
    if (!skillConfig) {
      if (action === 'hurt' || action === 'reload' || action === 'idle' || action === 'move') {
        this.enterState(action, true);
      }
      return;
    }
    if (!this.isSkillEnabled(action)) return;

    const bypassCd = this.noCooldown && this.isFocusedHero;
    const cd = this.cooldowns[action] ?? 0;
    if (cd > 0 && !this.paused && !bypassCd) return;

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

    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = 1 + speedStep * this.personalPassives.speed;
    this.cooldowns[action] = bypassCd ? 0 : skillConfig.cooldown / speedMult;
    this.pendingAimMode = aimMode;
    this.lockedFrame = null;
    this.enterState(action, true);
  }

  private startReload(): void {
    if (this.reloadRemaining > 0) return;
    this.reloadTotal = this.getReloadDuration();
    this.reloadRemaining = this.reloadTotal;
    this.bus.emit('player:reloading', { heroId: this.id, duration: this.reloadTotal });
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
    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = ATTACK_STATES.has(this.state)
      ? 1 + speedStep * this.personalPassives.speed
      : 1;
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
    const skills = runtimeConfig.gunner.skills;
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
    skillConfig: HeroSkillConfig,
    clip: AnimationClipMeta,
    aimMode: 'manual' | 'auto'
  ): void {
    const dmgStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
    const damageMult = 1 + dmgStep * this.personalPassives.damage;
    const buffFields = this.buffs.getFields();
    const buffMult = buffFields.damageBuffRemaining > 0 ? 1 + buffFields.damageBuffPercent / 100 : 1;
    const baseDamage = (runtimeConfig.gunner.baseDamage * skillConfig.damagePercent) / 100;
    const scaledDamage = Math.max(1, Math.round(baseDamage * damageMult * buffMult));
    const critChancePercent = runtimeConfig.gunner.critChancePercent ?? 3;
    const critDamagePercent = runtimeConfig.gunner.critDamagePercent ?? 150;

    const offset = clip.muzzleOffset ?? { x: 64, y: -56 };
    const scale = runtimeConfig.gunner.spriteScale;
    const spawnY = this.y + offset.y * scale;

    const useAutoLinearBullet =
      action === 'shoot' && (this.autoFire || !this.isFocusedHero || aimMode === 'auto');
    let aimX = this.manualAimX;
    let aimY = this.manualAimY;
    const shouldAutoPick =
      aimMode === 'auto' || (action === 'shoot' && (this.autoFire || !this.isFocusedHero));
    if (shouldAutoPick) {
      const target = this.selectAutoTarget(action === 'shoot' ? this.getNormalRange() : undefined);
      if (target) {
        aimX = target.x;
        aimY =
          target.y -
          target.hoverHeight -
          target.hitboxOffsetY -
          target.hitboxHeight * 0.5;
      }
    }

    if (action === 'shoot' && !useAutoLinearBullet) {
      const clamped = this.clampToNormalRange(aimX, aimY, spawnY);
      aimX = clamped.x;
      aimY = clamped.y;
    }

    const shootDir: FacingDirection = aimX <= this.x ? -1 : 1;
    this.facing = shootDir;
    const effectiveMuzzleX = Math.min(offset.x * scale, Math.max(8, Math.abs(aimX - this.x) * 0.45));
    const spawnX = this.x + shootDir * effectiveMuzzleX;
    const safeAimX =
      action === 'shoot'
        ? Math.abs(aimX - spawnX) < 6
          ? spawnX + shootDir * 12
          : aimX
        : Math.abs(aimX - spawnX) < 12
        ? spawnX + shootDir * 36
        : aimX;
    const baseAngle = Math.atan2(aimY - spawnY, safeAimX - spawnX);

    const damageType = skillConfig.damageType ?? runtimeConfig.gunner.damageType;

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
          direction: shootDir,
          angle: a,
          aimX: safeAimX,
          aimY,
          damage: scaledDamage,
          damageType,
          groundY: this.groundY,
          critChancePercent,
          critDamagePercent,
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
          x: spawnX + shootDir * i * 8,
          y: spawnY,
          direction: shootDir,
          angle: baseAngle + spreadOffset,
          aimX: safeAimX,
          aimY,
          damage: scaledDamage,
          damageType,
          groundY: this.groundY,
          critChancePercent,
          critDamagePercent,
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
        const gx = Math.max(40, Math.min(1080, safeAimX + (offsets[i] ?? 0)));
        const gy = Math.max(296, Math.min(502, aimY + (i - 1) * 14));
        this.bus.emit('player:projectile_spawned', {
          attackerId: this.id,
          projectileType: 'grenade',
          x: spawnX,
          y: spawnY - 8,
          direction: shootDir,
          angle: baseAngle,
          aimX: gx,
          aimY: gy,
          damage: scaledDamage,
          damageType,
          groundY: this.groundY,
          critChancePercent,
          critDamagePercent,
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
      direction: shootDir,
      angle: baseAngle,
      aimX: safeAimX,
      aimY,
      damage: scaledDamage,
      damageType,
      groundY: this.groundY,
      critChancePercent,
      critDamagePercent,
      useLinearBullet: useAutoLinearBullet,
      maxRange: action === 'shoot' ? this.getNormalRange() : undefined,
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
    const buffFields = this.buffs.getFields();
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
      damageBuffPercent: buffFields.damageBuffPercent,
      damageBuffRemaining: buffFields.damageBuffRemaining,
      shieldBuffRemaining: buffFields.shieldBuffRemaining,
      healBuffRemaining: buffFields.healBuffRemaining,
      healBuffPerSec: buffFields.healBuffPerSec,
      cooldowns: { ...this.cooldowns },
      disabledSkills: Array.from(this.disabledSkills),
    });
  }
}
