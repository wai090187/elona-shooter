import levelStats from '../levels/stats.json';
import mageAnimationsData from './mage_animations.json';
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
  'mage_beam',
  'mage_lightning_chain',
  'mage_frozen',
  'mage_flame',
  'mage_lightning_strike',
]);

const AUTO_SKILL_POOL: readonly PlayerActionState[] = [
  'mage_beam',
  'mage_lightning_chain',
  'mage_frozen',
  'mage_flame',
  'mage_lightning_strike',
];

function isAirborneEnemy(t: TargetSnapshot): boolean {
  return t.hoverHeight >= 60 || t.kind === 'bird' || t.kind === 'bird_big';
}

function isGroundOnlyMageSkill(action: PlayerActionState): boolean {
  return action === 'mage_frozen' || action === 'mage_flame';
}

function clampToGroundLaneY(y: number): number {
  return Math.max(levelStats.laneTopY, Math.min(levelStats.laneBottomY, y));
}

export class MagePlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'mage';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private groundY: number;
  private spawnX: number;

  private x: number;
  private y: number;
  private vy = 0;
  private facing: FacingDirection = runtimeConfig.mage.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;
  private hitFlashTimer = 0;

  private castTotal = 0;
  private castRemaining = 0;

  private hp: number = runtimeConfig.mage.maxHp;
  private maxHp: number = runtimeConfig.mage.maxHp;
  private shield = 0;
  private maxShield = runtimeConfig.mage.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = runtimeConfig.mage.expBase ?? 100;
  private expMultiplier = 1;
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
    mage_beam: 0,
    mage_lightning_chain: 0,
    mage_frozen: 0,
    mage_flame: 0,
    mage_lightning_strike: 0,
  };
  private readonly disabledSkills = new Set<string>();

  private unsubscribers: Array<() => void> = [];

  constructor(
    bus: EventBus,
    _stageWidth: number,
    groundY: number,
    spawnX: number,
    id = 'main_mage_1',
    slotId: HeroSlotId = 'ground_0'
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
        this.manualAimX = x;
        this.manualAimY = y;
      }),
      this.bus.on('input:jump', () => {
        if (this.isFocusedHero) this.tryJump();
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
        this.castRemaining = 0;
        this.castTotal = 0;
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
        const nextMaxHp = Math.max(1, runtimeConfig.mage.maxHp);
        if (this.maxHp !== nextMaxHp) {
          const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
          this.maxHp = nextMaxHp;
          this.maxShield = nextMaxHp;
          this.hp =
            this.hp <= 0 ? 0 : Math.min(nextMaxHp, Math.max(1, Math.round(nextMaxHp * ratio)));
          this.shield = Math.min(this.shield, nextMaxHp);
        }
        if (this.level === 1 && this.exp === 0) {
          this.expToNextLevel = runtimeConfig.mage.expBase ?? 100;
        }
        this.emitStateChanged();
      })
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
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

  setSkillEnabled(skillKey: string, enabled: boolean): void {
    if (skillKey === 'shoot') return;
    if (enabled) this.disabledSkills.delete(skillKey);
    else this.disabledSkills.add(skillKey);
    this.emitStateChanged();
  }

  isSkillEnabled(skillKey: string): boolean {
    const cfg = runtimeConfig.mage.skills[skillKey];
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

  getNormalRange(): number {
    return Math.max(80, runtimeConfig.mage.normalRange ?? 1050);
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
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
      reloadTotal: 0,
      usesAmmo: false,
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
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
      reloadTotal: 0,
      usesAmmo: false,
      reviveRemaining: this.reviveRemaining,
      reviveTotal: this.reviveTotal,
      spriteScale: runtimeConfig.mage.spriteScale,
      muzzleFlashTimer: 0,
      recoilOffsetX: 0,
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
      castRemaining: this.castRemaining,
      castTotal: this.castTotal,
    };
  }

  private selectAutoTarget(maxRange?: number, groundOnly = false): TargetSnapshot | null {
    const originY = this.y - 30;
    const aliveInRange = this.activeTargets.filter((t) => {
      if (!t.alive || t.stealthed) return false;
      if (groundOnly && isAirborneEnemy(t)) return false;
      if (typeof maxRange === 'number') {
        const targetCenterY = t.y - t.hoverHeight - t.hitboxOffsetY - t.hitboxHeight * 0.5;
        if (Math.hypot(t.x - this.x, targetCenterY - originY) > maxRange) {
          return false;
        }
      }
      return true;
    });
    if (aliveInRange.length === 0) return null;

    if (!groundOnly && this.slotId === 'tower') {
      const flying = aliveInRange
        .filter((t) => isAirborneEnemy(t))
        .sort((a, b) => b.x - a.x);
      if (flying.length > 0) return flying[0];
    }

    aliveInRange.sort((a, b) => b.x - a.x);
    return aliveInRange[0];
  }

  private tryJump(): void {
    if (this.state === 'death' || this.hp <= 0) return;
    if (this.y < this.groundY || this.castRemaining > 0) return;
    if (ATTACK_STATES.has(this.state)) return;
    this.vy = -(runtimeConfig.mage.jumpVelocity ?? 360);
    this.y -= 1;
    this.enterState('jump');
  }

  update(dt: number): void {
    if (this.paused) return;

    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) {
        this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
      }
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

    if (this.y < this.groundY || this.vy < 0) {
      this.vy += (runtimeConfig.mage.gravity ?? 1100) * dt;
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
      this.castRemaining <= 0 &&
      this.hp > 0 &&
      this.y >= this.groundY &&
      hasTarget
    ) {
      const hasGroundTarget = this.selectAutoTarget(undefined, true) !== null;
      const readySkills = AUTO_SKILL_POOL.filter(
        (skill) =>
          this.isSkillEnabled(skill) &&
          (this.cooldowns[skill] ?? 0) <= 0 &&
          (!isGroundOnlyMageSkill(skill) || hasGroundTarget)
      );
      if (readySkills.length > 0) {
        const chosen = readySkills[Math.floor(Math.random() * readySkills.length)];
        this.triggerAction(chosen, 'auto');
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
    const mitigatedDamage = computeArmorDamage(damage, damageType, runtimeConfig.mage.armorType);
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
      this.castRemaining = 0;
      this.castTotal = 0;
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
    const growthPercent = runtimeConfig.mage.expGrowthPercent ?? 10;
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
    this.expToNextLevel = runtimeConfig.mage.expBase ?? 100;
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
    this.castRemaining = 0;
    this.castTotal = 0;
    this.buffs.reset();
    this.x = this.spawnX;
    this.y = this.groundY;
    this.vy = 0;
    this.lockedFrame = null;
    this.enterState('idle', true);
    this.bus.emit('player:revived', { heroId: this.id });
    this.emitStateChanged();
  }

  triggerAction(action: PlayerActionState, aimMode: 'manual' | 'auto' = 'manual'): void {
    if (action === 'death') {
      this.hp = 0;
      this.castRemaining = 0;
      this.castTotal = 0;
      this.reviveTotal = Math.max(0.5, runtimeConfig.progression.heroReviveSeconds ?? 10);
      this.reviveRemaining = this.reviveTotal;
      this.enterState('death', true);
      this.bus.emit('player:died', { heroId: this.id });
      this.emitStateChanged();
      return;
    }

    if (this.hp <= 0) return;

    if (action === 'jump') {
      this.tryJump();
      return;
    }

    if (action === 'hurt' || action === 'idle' || action === 'move') {
      this.castRemaining = 0;
      this.castTotal = 0;
      this.enterState(action, true);
      return;
    }

    if (this.castRemaining > 0) return;

    const skillConfig = runtimeConfig.mage.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;

    const bypassCd = this.noCooldown && this.isFocusedHero;
    const cd = this.cooldowns[action] ?? 0;
    if (cd > 0 && !this.paused && !bypassCd) return;

    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = 1 + speedStep * this.personalPassives.speed;
    this.cooldowns[action] = bypassCd ? 0 : skillConfig.cooldown / speedMult;

    const castTime = Math.max(0, skillConfig.castTime ?? 0);
    this.castTotal = castTime;
    this.castRemaining = castTime;
    this.pendingAimMode = aimMode;
    this.lockedFrame = null;
    this.orientFacing(action, aimMode);
    this.enterState(action, true);
  }

  private orientFacing(action: PlayerActionState, aimMode: 'manual' | 'auto'): void {
    let aimX = this.manualAimX;
    if (aimMode === 'auto') {
      const groundOnly = isGroundOnlyMageSkill(action);
      const target = this.selectAutoTarget(
        action === 'shoot' ? this.getNormalRange() : undefined,
        groundOnly
      );
      if (target) aimX = target.x;
    }
    this.facing = aimX <= this.x ? -1 : 1;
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

    if (this.castRemaining > 0 && ATTACK_STATES.has(this.state)) {
      this.castRemaining = Math.max(0, this.castRemaining - dt);
      const holdFrame = Math.max(
        0,
        Math.min((clip.releaseFrame ?? clip.frames.length - 1) - 1, clip.frames.length - 1)
      );
      if (this.state === 'mage_lightning_chain' && holdFrame >= 3) {
        const castProgress =
          1 - this.castRemaining / Math.max(0.1, this.castTotal || 1);
        if (castProgress < 0.22) {
          this.frameIndex = 0;
        } else if (castProgress < 0.48) {
          this.frameIndex = 1;
        } else if (castProgress < 0.72) {
          this.frameIndex = 2;
        } else {
          this.frameIndex = Math.floor(castProgress * 22) % 2 === 0 ? 3 : 2;
        }
      } else {
        this.frameTimer += dt;
        while (this.frameTimer >= frameDuration) {
          this.frameTimer -= frameDuration;
          if (this.frameIndex < holdFrame) {
            this.frameIndex++;
          } else if (holdFrame > 0) {
            this.frameIndex = Math.max(0, holdFrame - 1);
          }
        }
      }
      if (this.castRemaining <= 0) {
        this.castTotal = 0;
        this.frameIndex = Math.min(
          clip.releaseFrame ?? clip.frames.length - 1,
          clip.frames.length - 1
        );
        this.frameTimer = 0;
        if (!this.releaseFiredForClip) {
          this.releaseFiredForClip = true;
          this.spawnProjectileForCurrentState(clip);
        }
        this.emitStateChanged();
      }
      return;
    }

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
    const skillConfig = runtimeConfig.mage.skills[this.state];
    if (!skillConfig) return;
    this.fireSkillProjectiles(this.state, skillConfig, clip, this.pendingAimMode);
  }

  private fireSkillProjectiles(
    action: PlayerActionState,
    skillConfig: HeroSkillConfig,
    clip: AnimationClipMeta,
    aimMode: 'manual' | 'auto'
  ): void {
    const baseDamage =
      typeof skillConfig.damagePercent === 'number'
        ? (runtimeConfig.mage.baseDamage * skillConfig.damagePercent) / 100
        : skillConfig.damage;
    const dmgStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
    const damageMult = 1 + dmgStep * this.personalPassives.damage;
    const buffFields = this.buffs.getFields();
    const buffMult = buffFields.damageBuffRemaining > 0 ? 1 + buffFields.damageBuffPercent / 100 : 1;
    const scaledDamage = Math.max(1, Math.round(baseDamage * damageMult * buffMult));
    const critChancePercent = runtimeConfig.mage.critChancePercent ?? 8;
    const critDamagePercent = runtimeConfig.mage.critDamagePercent ?? 150;

    const groundOnly = isGroundOnlyMageSkill(action);
    let aimX = this.manualAimX;
    let aimY = this.manualAimY;
    if (aimMode === 'auto') {
      const target = this.selectAutoTarget(
        action === 'shoot' ? this.getNormalRange() : undefined,
        groundOnly
      );
      if (target) {
        aimX = target.x;
        aimY = groundOnly
          ? target.y
          : target.y -
            target.hoverHeight -
            target.hitboxOffsetY -
            target.hitboxHeight * 0.5;
      }
    }
    if (groundOnly || action === 'mage_lightning_strike') {
      aimY = clampToGroundLaneY(aimY);
    }

    const shootDir: FacingDirection = aimX <= this.x ? -1 : 1;
    this.facing = shootDir;
    const offset = clip.muzzleOffset ?? { x: 64, y: -62 };
    const scale = runtimeConfig.mage.spriteScale;
    const effectiveMuzzleX =
      action === 'mage_lightning_chain'
        ? offset.x * scale
        : Math.min(offset.x * scale, Math.max(10, Math.abs(aimX - this.x) * 0.45));
    const spawnX = this.x + shootDir * effectiveMuzzleX;
    const spawnY = this.y + offset.y * scale;
    const safeAimX = Math.abs(aimX - spawnX) < 12 ? spawnX + shootDir * 36 : aimX;
    const angle = Math.atan2(aimY - spawnY, safeAimX - spawnX);
    const damageType = skillConfig.damageType ?? runtimeConfig.mage.damageType;

    this.bus.emit('player:projectile_spawned', {
      attackerId: this.id,
      projectileType: skillConfig.projectileType,
      x: spawnX,
      y: spawnY,
      direction: shootDir,
      angle,
      aimX: safeAimX,
      aimY,
      damage: scaledDamage,
      damageType,
      groundY: this.groundY,
      critChancePercent,
      critDamagePercent,
      dotDps: skillConfig.dotDps,
      dotDuration: skillConfig.dotDuration,
      chainCount: skillConfig.chainCount,
      freezeDuration: skillConfig.freezeDuration,
      maxRange: action === 'shoot' ? this.getNormalRange() : undefined,
    });
  }

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    return (
      (mageAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ??
      mageAnimationsData.animations.idle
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
      ammo: 0,
      maxAmmo: 0,
      reloadRemaining: 0,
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
