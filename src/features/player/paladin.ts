import paladinAnimationsData from './paladin_animations.json';
import squadStats from '../squad/stats.json';
import { computeArmorDamage } from '../../shared/damage_matrix';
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
import { executePaladinSkillRelease } from './paladin_skills';
import { HeroBuffTracker } from './shared/hero_buffs';

const ATTACK_STATES = new Set<PlayerActionState>([
  'shoot',
  'pala_earth_wave',
  'pala_shield',
  'pala_shield_bash',
  'pala_holy_jump',
  'pala_immortal',
]);

const AUTO_SKILL_POOL: readonly PlayerActionState[] = [
  'pala_earth_wave',
  'pala_shield',
  'pala_shield_bash',
  'pala_holy_jump',
  'pala_immortal',
];

export class PaladinPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'paladin';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private groundY: number;
  private spawnX: number;

  private x: number;
  private y: number;
  private vy = 0;
  private holyJumpVx = 0;
  private pendingHolyJumpDist = 0;
  private bashDashRemaining = 0;
  private bashDashVx = 0;
  private facing: FacingDirection = runtimeConfig.paladin.facing as FacingDirection;
  private state: PlayerActionState = 'idle';
  private frameIndex = 0;
  private frameTimer = 0;
  private releaseFiredForClip = false;
  private hitFlashTimer = 0;

  private hp: number = runtimeConfig.paladin.maxHp;
  private maxHp: number = runtimeConfig.paladin.maxHp;
  private shield = 0;
  private maxShield = runtimeConfig.paladin.maxHp;
  private level = 1;
  private exp = 0;
  private expToNextLevel: number = runtimeConfig.paladin.expBase ?? 100;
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

  private moveAxisX: -1 | 0 | 1 = 0;
  private moveAxisY: -1 | 0 | 1 = 0;
  private manualMoveTarget: { x: number; y: number } | null = null;
  private pursuitTargetId: number | null = null;
  private manualAimX: number;
  private manualAimY: number;

  private personalPassives: Record<PersonalPassiveId, number> = {
    damage: 0,
    speed: 0,
    reloading: 0,
    ammo: 0,
  };

  private readonly cooldowns: Record<string, number> = {
    shoot: 0,
    pala_earth_wave: 0,
    pala_shield: 0,
    pala_shield_bash: 0,
    pala_holy_jump: 0,
    pala_immortal: 0,
  };
  private readonly disabledSkills = new Set<string>();
  private unsubscribers: Array<() => void> = [];

  constructor(
    bus: EventBus,
    _stageWidth: number,
    groundY: number,
    spawnX: number,
    id = 'main_paladin_1',
    slotId: HeroSlotId = 'ground_0'
  ) {
    this.id = id;
    this.slotId = slotId;
    this.bus = bus;
    this.groundY = this.clampY(groundY);
    this.spawnX = this.clampX(spawnX);
    this.x = this.spawnX;
    this.y = this.groundY;
    this.manualAimX = this.x - 120;
    this.manualAimY = this.y - 24;
    this.bindEvents();
  }

  private clampX(x: number): number {
    const b = squadStats.swordmanBounds;
    return Math.max(b.minX, Math.min(b.maxX, x));
  }

  private clampY(y: number): number {
    const b = squadStats.swordmanBounds;
    return Math.max(b.minY, Math.min(b.maxY, y));
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('input:move', ({ axis, axisY }) => {
        if (!this.isFocusedHero) return;
        this.moveAxisX = axis;
        this.moveAxisY = axisY ?? 0;
        if (this.moveAxisX !== 0 || this.moveAxisY !== 0) {
          this.manualMoveTarget = null;
        }
      }),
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
        this.triggerAction(action);
      }),
      this.bus.on('input:revive', () => this.revive()),
      this.bus.on('input:toggle_auto_fire', ({ enabled }) => {
        this.autoFire = enabled;
      }),
      this.bus.on('input:toggle_no_cooldown', ({ enabled }) => {
        this.noCooldown = enabled;
        if (enabled && this.isFocusedHero) {
          for (const key of Object.keys(this.cooldowns)) this.cooldowns[key] = 0;
          this.emitStateChanged();
        }
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
        if (!paused) this.lockedFrame = null;
      }),
      this.bus.on('input:select_preview_clip', ({ clip, frameIndex }) => {
        if (!this.isFocusedHero) return;
        if (clip === 'death') this.hp = 0;
        else if (this.hp <= 0) this.hp = this.maxHp;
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
        this.gainExp(Math.ceil(Math.ceil(score / 10) * this.expMultiplier));
      }),
      this.bus.on('settings:updated', () => {
        const nextMaxHp = Math.max(1, runtimeConfig.paladin.maxHp);
        if (this.maxHp !== nextMaxHp) {
          const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
          this.maxHp = nextMaxHp;
          this.maxShield = nextMaxHp;
          this.hp =
            this.hp <= 0 ? 0 : Math.min(nextMaxHp, Math.max(1, Math.round(nextMaxHp * ratio)));
          this.shield = Math.min(this.shield, nextMaxHp);
        }
        if (this.level === 1 && this.exp === 0) {
          this.expToNextLevel = runtimeConfig.paladin.expBase ?? 100;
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
    if (!focused) {
      this.moveAxisX = 0;
      this.moveAxisY = 0;
    } else {
      if (this.noCooldown) {
        for (const key of Object.keys(this.cooldowns)) this.cooldowns[key] = 0;
      }
      this.emitStateChanged();
    }
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    this.slotId = slotId;
    const cx = this.clampX(x);
    const cy = this.clampY(y);
    this.spawnX = cx;
    this.groundY = cy;
    this.x = cx;
    this.manualMoveTarget = null;
    if (this.vy === 0) this.y = cy;
  }

  moveTo(x: number, y: number): void {
    if (this.hp <= 0) return;
    this.manualMoveTarget = { x: this.clampX(x), y: this.clampY(y) };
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
    const cfg = runtimeConfig.paladin.skills[skillKey];
    if (cfg && cfg.enabled === false) return false;
    return !this.disabledSkills.has(skillKey);
  }

  applyPhaseHeal(fraction: number): void {
    if (this.hp <= 0 || fraction <= 0) return;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.round(this.maxHp * fraction)));
    this.emitStateChanged();
  }

  applyPhaseShield(fraction: number): void {
    if (this.hp <= 0 || fraction <= 0) return;
    this.shield = Math.min(this.maxShield, this.shield + Math.max(1, Math.round(this.maxHp * fraction)));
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
    const { nextShield, added } = this.buffs.applyTimedShield(amount, duration, this.shield, this.maxShield);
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
    const bf = this.buffs.getFields();
    return {
      id: this.id,
      heroClass: this.heroClass,
      slotId: this.slotId,
      x: Math.round(this.x),
      y: Math.round(this.groundY),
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
      damageBuffPercent: bf.damageBuffPercent,
      damageBuffRemaining: bf.damageBuffRemaining,
      shieldBuffRemaining: bf.shieldBuffRemaining,
      healBuffRemaining: bf.healBuffRemaining,
      healBuffPerSec: bf.healBuffPerSec,
      damageReductionPercent: bf.damageReductionPercent,
      damageReductionRemaining: bf.damageReductionRemaining,
      invulnerableRemaining: bf.invulnerableRemaining,
      activeVisualBuff: bf.activeVisualBuff,
      personalPassives: { ...this.personalPassives },
      state: this.state,
      cooldowns: { ...this.cooldowns },
      disabledSkills: Array.from(this.disabledSkills),
    };
  }

  getSnapshot(): PlayerSnapshot {
    const bf = this.buffs.getFields();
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
      spriteScale: runtimeConfig.paladin.spriteScale,
      muzzleFlashTimer: 0,
      recoilOffsetX: 0,
      hitFlashTimer: this.hitFlashTimer,
      damageBuffPercent: bf.damageBuffPercent,
      damageBuffRemaining: bf.damageBuffRemaining,
      shieldBuffRemaining: bf.shieldBuffRemaining,
      healBuffRemaining: bf.healBuffRemaining,
      healBuffPerSec: bf.healBuffPerSec,
      damageReductionPercent: bf.damageReductionPercent,
      damageReductionRemaining: bf.damageReductionRemaining,
      invulnerableRemaining: bf.invulnerableRemaining,
      activeVisualBuff: bf.activeVisualBuff,
      buffVisualAge: bf.buffVisualAge,
      autoFire: this.autoFire,
      aimX: this.manualAimX,
      aimY: this.manualAimY,
    };
  }

  private getCloseEngageDist(target: TargetSnapshot): number {
    return Math.min(54, Math.max(36, target.radius + 24));
  }

  private selectMeleePursuitTarget(): TargetSnapshot | null {
    const aliveGround = this.activeTargets.filter(
      (t) =>
        t.alive &&
        !t.stealthed &&
        t.hoverHeight < 60 &&
        t.kind !== 'bird' &&
        t.kind !== 'bird_big'
    );
    if (aliveGround.length === 0) {
      this.pursuitTargetId = null;
      return null;
    }
    let best = aliveGround[0];
    let bestScore = Infinity;
    for (const t of aliveGround) {
      let score = Math.hypot(t.x - this.x, (t.y - this.groundY) * 1.35) - t.x * 0.25;
      if (t.id === this.pursuitTargetId) score -= 90;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    this.pursuitTargetId = best.id;
    return best;
  }

  private hasTargetInMeleeReach(): TargetSnapshot | null {
    const candidates = this.activeTargets.filter(
      (t) =>
        t.alive &&
        !t.stealthed &&
        t.hoverHeight <= 42 &&
        Math.abs(t.x - this.x) <= this.getCloseEngageDist(t) &&
        Math.abs(t.y - this.groundY) <= 22
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x));
    return candidates[0];
  }

  update(dt: number): void {
    if (this.paused) return;

    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) this.cooldowns[key] = Math.max(0, this.cooldowns[key] - dt);
    }
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    const buffStep = this.buffs.update(dt, this.shield);
    this.shield = buffStep.nextShield;
    if (buffStep.healTickAmount > 0 && this.hp > 0) {
      const healed = this.applyFlatHeal(buffStep.healTickAmount);
      if (healed > 0) {
        this.bus.emit('monk:heal_tick', { heroId: this.id, x: this.x, y: this.groundY, amount: healed });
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

    if (this.bashDashRemaining > 0 && this.state === 'pala_shield_bash') {
      const stepDt = Math.min(dt, this.bashDashRemaining);
      this.bashDashRemaining = Math.max(0, this.bashDashRemaining - stepDt);
      this.x = this.clampX(this.x + this.bashDashVx * stepDt);
    }

    if (this.y < this.groundY || this.vy < 0) {
      this.vy += (runtimeConfig.paladin.gravity ?? 1100) * dt;
      this.y += this.vy * dt;
      if (this.holyJumpVx !== 0) {
        this.x = this.clampX(this.x + this.holyJumpVx * dt);
      }
      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.vy = 0;
        this.holyJumpVx = 0;
        if (this.state === 'jump') this.enterState('idle');
      }
    }

    if (this.hp > 0) {
      const speed = (runtimeConfig.paladin.moveSpeed ?? 165) * (1 + 0.03 * this.personalPassives.speed);
      const isAttacking = ATTACK_STATES.has(this.state);
      let isMoving = false;

      if (this.moveAxisX !== 0 || this.moveAxisY !== 0) {
        const len = Math.hypot(this.moveAxisX, this.moveAxisY);
        if (!isAttacking) {
          this.x = this.clampX(this.x + (this.moveAxisX / len) * speed * dt);
          const nextGroundY = this.clampY(this.groundY + (this.moveAxisY / len) * speed * 0.78 * dt);
          const jumpOffset = this.groundY - this.y;
          this.groundY = nextGroundY;
          this.y = nextGroundY - jumpOffset;
          if (this.moveAxisX !== 0) this.facing = this.moveAxisX > 0 ? 1 : -1;
          isMoving = true;
        }
      } else if (this.manualMoveTarget) {
        const dx = this.manualMoveTarget.x - this.x;
        const dy = this.manualMoveTarget.y - this.groundY;
        const dist = Math.hypot(dx, dy);
        if (dist <= 6) {
          this.x = this.manualMoveTarget.x;
          const jumpOffset = this.groundY - this.y;
          this.groundY = this.manualMoveTarget.y;
          this.y = this.groundY - jumpOffset;
          this.manualMoveTarget = null;
        } else if (!isAttacking) {
          const step = Math.min(dist, speed * dt);
          this.x = this.clampX(this.x + (dx / dist) * step);
          const nextGroundY = this.clampY(this.groundY + (dy / dist) * step);
          const jumpOffset = this.groundY - this.y;
          this.groundY = nextGroundY;
          this.y = nextGroundY - jumpOffset;
          if (Math.abs(dx) > 4) this.facing = dx > 0 ? 1 : -1;
          isMoving = true;
        }
      } else if ((this.autoFire || !this.isFocusedHero) && !isAttacking && this.vy === 0) {
        const closeEnemy = this.hasTargetInMeleeReach();
        if (closeEnemy) {
          this.pursuitTargetId = closeEnemy.id;
          if (Math.abs(closeEnemy.x - this.x) > 6) this.facing = closeEnemy.x <= this.x ? -1 : 1;
        } else {
          const target = this.selectMeleePursuitTarget();
          if (target) {
            const contactOffset = Math.max(28, Math.min(42, target.radius + 14));
            const approachFromLeft = this.x < target.x - 18;
            const goalX = this.clampX(target.x + (approachFromLeft ? -contactOffset : contactOffset));
            const goalY = this.clampY(target.y);
            const dx = goalX - this.x;
            const dy = goalY - this.groundY;
            const dist = Math.hypot(dx, dy);
            const stopThreshold = this.state === 'move' ? 4 : 10;
            if (dist > stopThreshold) {
              const step = Math.min(dist, speed * dt);
              this.x = this.clampX(this.x + (dx / dist) * step);
              this.groundY = this.clampY(this.groundY + (dy / dist) * step);
              this.y = this.groundY;
              if (Math.abs(target.x - this.x) > 10) this.facing = target.x <= this.x ? -1 : 1;
              isMoving = true;
            } else if (Math.abs(target.x - this.x) > 6) {
              this.facing = target.x <= this.x ? -1 : 1;
            }
          }
        }
      }

      if (!isAttacking && this.state !== 'jump' && this.state !== 'hurt') {
        if (isMoving && this.state !== 'move') this.enterState('move');
        else if (!isMoving && this.state === 'move') this.enterState('idle');
      }

      const canAutoAct = this.autoFire || !this.isFocusedHero;
      const meleeTarget = this.hasTargetInMeleeReach();
      const hasAnyGroundTarget = this.selectMeleePursuitTarget() !== null;
      if (canAutoAct && !isAttacking && this.state !== 'jump' && this.y >= this.groundY) {
        if (meleeTarget) {
          this.facing = meleeTarget.x <= this.x ? -1 : 1;
          const readySkills = AUTO_SKILL_POOL.filter(
            (skill) => this.isSkillEnabled(skill) && (this.cooldowns[skill] ?? 0) <= 0
          );
          if (readySkills.length > 0) {
            this.triggerAction(readySkills[Math.floor(Math.random() * readySkills.length)]);
          } else if (this.cooldowns.shoot <= 0) {
            this.triggerAction('shoot');
          }
        } else if (hasAnyGroundTarget && this.isSkillEnabled('pala_earth_wave') && this.cooldowns.pala_earth_wave <= 0) {
          const t = this.selectMeleePursuitTarget();
          if (t && Math.abs(t.x - this.x) <= 280 && Math.abs(t.y - this.groundY) <= 50) {
            this.facing = t.x <= this.x ? -1 : 1;
            this.triggerAction('pala_earth_wave');
          }
        }
      }
    }

    this.advanceAnimation(dt);
  }

  private tryJump(): void {
    if (this.state === 'death' || this.hp <= 0 || this.y < this.groundY || ATTACK_STATES.has(this.state)) {
      return;
    }
    this.vy = -(runtimeConfig.paladin.jumpVelocity ?? 350);
    this.y -= 1;
    this.enterState('jump');
  }

  takeDamage(
    damage: number,
    damageType: DamageType = 'slash'
  ): { mitigatedDamage: number; shieldAbsorbed: number; hpDamage: number } {
    if (this.state === 'death' || this.hp <= 0 || damage <= 0) {
      return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0 };
    }
    const bf = this.buffs.getFields();
    if (bf.invulnerableRemaining > 0) {
      return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0 };
    }
    let mitigatedDamage = computeArmorDamage(damage, damageType, runtimeConfig.paladin.armorType);
    if (bf.damageReductionRemaining > 0 && bf.damageReductionPercent > 0) {
      mitigatedDamage = Math.max(
        1,
        Math.round(mitigatedDamage * (1 - bf.damageReductionPercent / 100))
      );
    }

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
    const growthPercent = runtimeConfig.paladin.expGrowthPercent ?? 10;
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
    this.expToNextLevel = runtimeConfig.paladin.expBase ?? 100;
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
    this.vy = 0;
    this.holyJumpVx = 0;
    this.pendingHolyJumpDist = 0;
    this.bashDashRemaining = 0;
    this.bashDashVx = 0;
    this.manualMoveTarget = null;
    this.pursuitTargetId = null;
    this.lockedFrame = null;
    this.enterState('idle', true);
    this.bus.emit('player:revived', { heroId: this.id });
    this.emitStateChanged();
  }

  triggerAction(action: PlayerActionState): void {
    if (action === 'death') {
      this.hp = 0;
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
      this.enterState(action, true);
      return;
    }

    const skillConfig = runtimeConfig.paladin.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;

    const bypassCd = this.noCooldown && this.isFocusedHero;
    const cd = this.cooldowns[action] ?? 0;
    if (cd > 0 && !this.paused && !bypassCd) return;

    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = 1 + speedStep * this.personalPassives.speed;
    this.cooldowns[action] = bypassCd ? 0 : skillConfig.cooldown / speedMult;
    this.lockedFrame = null;

    if (action === 'pala_shield_bash') {
      const target = this.selectMeleePursuitTarget();
      if (target) this.facing = target.x <= this.x ? -1 : 1;
      const dashDist = Math.max(32, skillConfig.dashDistance ?? 88);
      const slideDist = dashDist * 0.55;
      const slideDur = 0.22;
      this.bashDashRemaining = slideDur;
      this.bashDashVx = (this.facing * slideDist) / slideDur;
    }

    if (action === 'pala_holy_jump') {
      const target = this.selectMeleePursuitTarget();
      if (target) this.facing = target.x <= this.x ? -1 : 1;
      this.pendingHolyJumpDist = Math.min(
        skillConfig.dashDistance ?? 120,
        target ? Math.abs(target.x - this.x) : 96
      );
      this.bus.emit('player:paladin_audio', { sound: 'pala_holy_jump_takeoff' });
      this.bus.emit('player:melee_attack', {
        attackerId: this.id,
        kind: 'pala_holy_jump',
        x: this.x,
        y: this.groundY,
        direction: this.facing,
        radius: 44,
        comboStep: 1,
        suppressAudio: true,
      });
    }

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

  private checkReleaseTrigger(clip: AnimationClipMeta): void {
    if (
      !this.releaseFiredForClip &&
      typeof clip.releaseFrame === 'number' &&
      this.frameIndex >= clip.releaseFrame
    ) {
      this.releaseFiredForClip = true;
      this.bashDashRemaining = 0;
      executePaladinSkillRelease(
        {
          id: this.id,
          x: this.x,
          groundY: this.groundY,
          facing: this.facing,
          personalDamageRank: this.personalPassives.damage,
          buffs: this.buffs,
          activeTargets: this.activeTargets,
          bus: this.bus,
          clampX: (v) => this.clampX(v),
          setX: (v) => {
            this.x = v;
          },
          applySelfShield: (amount, duration) => {
            this.applyTimedShield(amount, duration);
          },
        },
        this.state
      );
    }
  }

  private advanceAnimation(dt: number): void {
    if (this.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.state);
    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = ATTACK_STATES.has(this.state) ? 1 + speedStep * this.personalPassives.speed : 1;
    const frameDuration = 1 / (clip.fps * speedMult);
    this.frameTimer += dt;
    this.checkReleaseTrigger(clip);

    while (this.frameTimer >= frameDuration) {
      this.frameTimer -= frameDuration;
      if (this.frameIndex + 1 < clip.frames.length) {
        this.frameIndex++;
        if (
          this.state === 'pala_holy_jump' &&
          this.frameIndex === 1 &&
          this.pendingHolyJumpDist > 0
        ) {
          const airTime = 0.24;
          const g = runtimeConfig.paladin.gravity ?? 1100;
          this.vy = -(g * airTime) * 0.5;
          this.y -= 1;
          this.holyJumpVx = (this.facing * Math.max(40, this.pendingHolyJumpDist)) / airTime;
          this.pendingHolyJumpDist = 0;
        }
        this.checkReleaseTrigger(clip);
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

  private getClipMeta(state: PlayerActionState): AnimationClipMeta {
    return (
      (paladinAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ??
      paladinAnimationsData.animations.idle
    );
  }

  private emitStateChanged(): void {
    if (!this.isFocusedHero) return;
    const clip = this.getClipMeta(this.state);
    const bf = this.buffs.getFields();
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
      damageBuffPercent: bf.damageBuffPercent,
      damageBuffRemaining: bf.damageBuffRemaining,
      shieldBuffRemaining: bf.shieldBuffRemaining,
      healBuffRemaining: bf.healBuffRemaining,
      healBuffPerSec: bf.healBuffPerSec,
      damageReductionPercent: bf.damageReductionPercent,
      damageReductionRemaining: bf.damageReductionRemaining,
      invulnerableRemaining: bf.invulnerableRemaining,
      cooldowns: { ...this.cooldowns },
      disabledSkills: Array.from(this.disabledSkills),
    });
  }
}
