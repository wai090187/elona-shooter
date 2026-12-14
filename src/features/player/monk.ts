import monkAnimationsData from './monk_animations.json';
import { runtimeConfig } from '../../shared/runtime_config';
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

export type MonkSkillId =
  | 'monk_heal_single'
  | 'monk_shield_single'
  | 'monk_buff_damage'
  | 'monk_heal_all';

export interface MonkSupportHandlers {
  shouldAutoCast: (skill: MonkSkillId, hasEnemies: boolean) => boolean;
  executeSupportSkill: (params: {
    casterId: string;
    skill: MonkSkillId;
    power: number;
    buffPercent: number;
    buffDuration: number;
  }) => Array<{ heroId: string; x: number; y: number; label: string }>;
}

const MONK_SKILLS: readonly MonkSkillId[] = [
  'monk_heal_single',
  'monk_heal_all',
  'monk_shield_single',
  'monk_buff_damage',
];

const CAST_STATES = new Set<PlayerActionState>(['shoot', ...MONK_SKILLS]);

export class MonkPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'monk';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly supportHandlers: MonkSupportHandlers;
  private groundY: number;
  private x: number;
  private y: number;
  private facing: FacingDirection = runtimeConfig.monk.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;

  private hp: number = runtimeConfig.monk.maxHp;
  private maxHp: number = runtimeConfig.monk.maxHp;
  private shield = 0;
  private maxShield = runtimeConfig.monk.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = runtimeConfig.monk.expBase ?? 100;
  private expMultiplier = 1;

  private autoFire = true;
  private noCooldown = false;
  private paused = false;
  private isFocusedHero = false;
  private lockedFrame: number | null = null;
  private hasActiveEnemies = false;
  private manualAimX: number;
  private manualAimY: number;
  private readonly buffs = new HeroBuffTracker();

  private personalPassives: Record<PersonalPassiveId, number> = {
    damage: 0,
    speed: 0,
    reloading: 0,
    ammo: 0,
  };

  private readonly cooldowns: Record<string, number> = {
    monk_heal_single: 0,
    monk_shield_single: 0,
    monk_buff_damage: 0,
    monk_heal_all: 0,
  };
  private readonly disabledSkills = new Set<string>();

  private unsubscribers: Array<() => void> = [];

  constructor(
    bus: EventBus,
    groundY: number,
    spawnX: number,
    supportHandlers: MonkSupportHandlers,
    id = 'main_monk_1',
    slotId: HeroSlotId = 'wall'
  ) {
    this.id = id;
    this.slotId = slotId;
    this.bus = bus;
    this.supportHandlers = supportHandlers;
    this.groundY = groundY;
    this.x = spawnX;
    this.y = groundY;
    this.manualAimX = spawnX - 180;
    this.manualAimY = groundY + 90;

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
        this.triggerAction(action);
      }),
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
        const defs = monkAnimationsData.animations as Record<string, AnimationClipMeta>;
        if (!defs[clip]) return;
        this.state = clip;
        this.frameIndex = frameIndex ?? 0;
        this.frameTimer = 0;
        this.releaseFiredForClip = false;
        this.lockedFrame = typeof frameIndex === 'number' ? frameIndex : null;
        this.emitStateChanged();
      }),
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.syncEnemyPresence(targets);
      }),
      this.bus.on('level:bosses_updated', ({ targets }) => {
        if (targets.length > 0) this.hasActiveEnemies = true;
      }),
      this.bus.on('settings:updated', () => {
        const cfg = runtimeConfig.monk;
        const levelMult = 1 + (this.level - 1) * 0.1;
        this.maxHp = Math.max(1, Math.round(cfg.maxHp * levelMult));
        this.maxShield = this.maxHp;
        this.hp = Math.min(this.maxHp, this.hp);
        this.shield = Math.min(this.maxShield, this.shield);
        this.emitStateChanged();
      })
    );
  }

  private syncEnemyPresence(targets: TargetSnapshot[]): void {
    this.hasActiveEnemies = targets.length > 0;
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
    this.x = x;
    this.groundY = y;
    this.y = y;
  }

  setExpMultiplier(mult: number): void {
    this.expMultiplier = Math.max(1, mult);
  }

  upgradePersonalPassive(passiveId: PersonalPassiveId): boolean {
    if (passiveId === 'reloading' || passiveId === 'ammo') return false;
    this.personalPassives[passiveId] = (this.personalPassives[passiveId] ?? 0) + 1;
    return true;
  }

  setSkillEnabled(skillKey: string, enabled: boolean): void {
    if (skillKey === 'shoot') return;
    if (enabled) this.disabledSkills.delete(skillKey);
    else this.disabledSkills.add(skillKey);
    if (this.isFocusedHero) {
      this.emitStateChanged();
    }
  }

  isSkillEnabled(skillKey: string): boolean {
    const cfg = runtimeConfig.monk.skills[skillKey];
    if (cfg && cfg.enabled === false) return false;
    return !this.disabledSkills.has(skillKey);
  }

  applyPhaseShield(fractionOfMaxHp: number): void {
    if (fractionOfMaxHp <= 0) return;
    const bonus = Math.max(1, Math.round(this.maxHp * fractionOfMaxHp));
    this.shield = Math.min(this.maxShield, this.shield + bonus);
  }

  applyPhaseHeal(fractionOfMaxHp: number): void {
    if (fractionOfMaxHp <= 0) return;
    const heal = Math.max(1, Math.round(this.maxHp * fractionOfMaxHp));
    this.hp = Math.min(this.maxHp, this.hp + heal);
  }

  applyFlatHeal(amount: number): number {
    if (amount <= 0) return 0;
    const prev = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    return this.hp - prev;
  }

  applyFlatShield(amount: number): number {
    if (amount <= 0) return 0;
    const prev = this.shield;
    this.shield = Math.min(this.maxShield, this.shield + Math.round(amount));
    return this.shield - prev;
  }

  applyTimedShield(amount: number, duration: number): number {
    if (amount <= 0 || duration <= 0) return 0;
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
    if (healPerSec <= 0 || duration <= 0) return;
    this.buffs.applyHealOverTime(healPerSec, duration);
    this.emitStateChanged();
  }

  isAlive(): boolean {
    return this.hp > 0;
  }

  // Wall Monk is strictly untargetable and never takes damage from monsters or bosses.
  takeDamage(
    _damage: number,
    _damageType?: DamageType
  ): { mitigatedDamage: number; shieldAbsorbed: number; hpDamage: number } {
    // Intentional no-op: Monk stands safely atop the Stone Castle Wall.
    return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0 };
  }

  triggerAction(action: PlayerActionState): void {
    if (this.hp <= 0) return;

    const picked = action === 'shoot' ? this.pickBestReadySkill() : action;
    if (!picked) return;
    const normalizedAction: PlayerActionState = picked;

    if (
      normalizedAction === 'hurt' ||
      normalizedAction === 'death' ||
      normalizedAction === 'idle'
    ) {
      this.enterState(normalizedAction);
      return;
    }

    if (!CAST_STATES.has(normalizedAction)) return;
    if (!this.isSkillEnabled(normalizedAction)) return;
    const bypassCd = this.noCooldown && this.isFocusedHero;
    if ((this.cooldowns[normalizedAction] ?? 0) > 0.05 && !bypassCd) return;
    if (CAST_STATES.has(this.state) && !bypassCd) return;

    this.enterState(normalizedAction);
  }

  private pickBestReadySkill(): MonkSkillId | null {
    for (const skill of MONK_SKILLS) {
      if (this.isSkillEnabled(skill) && (this.cooldowns[skill] ?? 0) <= 0.05) {
        return skill;
      }
    }
    return null;
  }

  private enterState(next: PlayerActionState): void {
    this.state = next;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.releaseFiredForClip = false;
    this.lockedFrame = null;
    if (this.isFocusedHero) {
      this.emitStateChanged();
    }
  }

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    const defs = monkAnimationsData.animations as Record<string, AnimationClipMeta>;
    return defs[state] ?? defs.idle;
  }

  private getSpeedCooldownMultiplier(): number {
    const step = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    return 1 + (this.personalPassives.speed ?? 0) * step;
  }

  private computeSupportPower(skill: MonkSkillId): {
    power: number;
    buffPercent: number;
    buffDuration: number;
  } {
    const cfg = runtimeConfig.monk;
    const skillCfg = cfg.skills[skill];
    const levelMult = 1 + (this.level - 1) * 0.1;
    const damageStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
    const passiveMult = 1 + (this.personalPassives.damage ?? 0) * damageStep;
    const dmgPct = skillCfg?.damagePercent ?? 100;
    const power = Math.max(
      1,
      Math.round(cfg.baseDamage * (dmgPct / 100) * levelMult * passiveMult)
    );
    const defaultDuration =
      skill === 'monk_shield_single' || skill === 'monk_heal_all' ? 5.0 : 8.0;
    return {
      power,
      buffPercent: skillCfg?.buffPercent ?? 35,
      buffDuration: skillCfg?.buffDuration ?? defaultDuration,
    };
  }

  private fireSupportRelease(skill: MonkSkillId): void {
    const skillCfg = runtimeConfig.monk.skills[skill];
    if (skillCfg) {
      this.cooldowns[skill] =
        this.noCooldown && this.isFocusedHero ? 0 : Math.max(0.2, skillCfg.cooldown);
    }
    const { power, buffPercent, buffDuration } = this.computeSupportPower(skill);
    const targets = this.supportHandlers.executeSupportSkill({
      casterId: this.id,
      skill,
      power,
      buffPercent,
      buffDuration,
    });
    if (targets.length > 0) {
      this.bus.emit('monk:support_cast', {
        casterId: this.id,
        skill,
        targets,
      });
      this.gainExp(Math.max(1, Math.round(12 * this.expMultiplier)));
    }
  }

  private gainExp(amount: number): void {
    this.exp += amount;
    let leveled = false;
    while (this.exp >= this.expToNextLevel) {
      this.exp -= this.expToNextLevel;
      this.level += 1;
      const growth = (runtimeConfig.monk.expGrowthPercent ?? 10) / 100;
      this.expToNextLevel = Math.max(10, Math.round(this.expToNextLevel * (1 + growth)));
      const levelMult = 1 + (this.level - 1) * 0.1;
      const nextMaxHp = Math.max(1, Math.round(runtimeConfig.monk.maxHp * levelMult));
      const hpDelta = Math.max(0, nextMaxHp - this.maxHp);
      this.maxHp = nextMaxHp;
      this.maxShield = nextMaxHp;
      this.hp = Math.min(this.maxHp, this.hp + hpDelta);
      leveled = true;
    }
    if (leveled) {
      this.bus.emit('player:leveled_up', {
        id: this.id,
        level: this.level,
        exp: this.exp,
        expToNextLevel: this.expToNextLevel,
        x: this.x,
        y: this.y,
      });
    }
    if (this.isFocusedHero) {
      this.emitStateChanged();
    }
  }

  update(dt: number): void {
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
      }
    }

    const cdMult = this.getSpeedCooldownMultiplier();
    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) {
        this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt * cdMult);
      }
    }

    if (this.paused || this.lockedFrame !== null) return;

    if (this.autoFire && this.state === 'idle') {
      for (const skill of MONK_SKILLS) {
        if (!this.isSkillEnabled(skill)) continue;
        if ((this.cooldowns[skill] ?? 0) <= 0.05) {
          if (this.supportHandlers.shouldAutoCast(skill, this.hasActiveEnemies)) {
            this.enterState(skill);
            break;
          }
        }
      }
    }

    const clip = this.getClipMeta(this.state);
    const frameDuration = 1 / Math.max(1, clip.fps);
    this.frameTimer += dt;

    while (this.frameTimer >= frameDuration) {
      this.frameTimer -= frameDuration;

      if (
        !this.releaseFiredForClip &&
        typeof clip.releaseFrame === 'number' &&
        this.frameIndex >= clip.releaseFrame &&
        MONK_SKILLS.includes(this.state as MonkSkillId)
      ) {
        this.releaseFiredForClip = true;
        this.fireSupportRelease(this.state as MonkSkillId);
      }

      if (this.frameIndex + 1 < clip.frames.length) {
        this.frameIndex += 1;
      } else if (clip.loop) {
        this.frameIndex = 0;
      } else if (this.state === 'death') {
        this.frameIndex = clip.frames.length - 1;
      } else {
        this.enterState('idle');
        return;
      }
    }

    if (this.isFocusedHero) {
      this.emitStateChanged();
    }
  }

  resetProgress(): void {
    const cfg = runtimeConfig.monk;
    this.level = 1;
    this.exp = 0;
    this.expToNextLevel = cfg.expBase ?? 100;
    this.maxHp = cfg.maxHp;
    this.hp = cfg.maxHp;
    this.shield = 0;
    this.maxShield = cfg.maxHp;
    this.buffs.reset();
    this.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 };
    for (const key of Object.keys(this.cooldowns)) {
      this.cooldowns[key] = 0;
    }
    this.enterState('idle');
  }

  revive(): void {
    this.hp = this.maxHp;
    this.buffs.reset();
    this.enterState('idle');
  }

  getSummary(): HeroSummary {
    const buffFields = this.buffs.getFields();
    return {
      id: this.id,
      heroClass: this.heroClass,
      slotId: this.slotId,
      x: this.x,
      y: this.y,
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
      reviveRemaining: 0,
      reviveTotal: 0,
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
      reviveRemaining: 0,
      reviveTotal: 0,
      spriteScale: runtimeConfig.monk.spriteScale,
      muzzleFlashTimer: 0,
      recoilOffsetX: 0,
      hitFlashTimer: 0,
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

  private emitStateChanged(): void {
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
