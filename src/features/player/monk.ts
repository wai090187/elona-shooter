import monkAnimationsData from './monk_animations.json';
import { createInitialHeroSkillLevels, getSkillLevelMultiplier, scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { getEffectiveHeroBaseDamage, getEffectiveHeroMaxHp } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState } from '../../shared/types';
import { createHeroActorState, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, setHeroFocusedState, setHeroSkillEnabled, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { rollAutoSkillMisfire } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import type { SavedHeroState } from '../../shared/save_types'; import { restoreHeroActorSaveState } from './shared/hero_save_ops'; import type { PlayerSnapshot } from './shared/player_snapshot';

export type MonkSkillId = 'monk_heal_single' | 'monk_shield_single' | 'monk_buff_damage' | 'monk_heal_all' | 'monk_revive';
export interface MonkSupportHandlers {
  shouldAutoCast: (skill: MonkSkillId, hasEnemies: boolean) => boolean;
  executeSupportSkill: (params: { casterId: string; skill: MonkSkillId; power: number; buffPercent: number; buffDuration: number; reviveHpPercent: number }) => Array<{ heroId: string; x: number; y: number; label: string; amount?: number }>;
}

const MONK_SKILLS: readonly MonkSkillId[] = ['monk_revive', 'monk_heal_single', 'monk_heal_all', 'monk_shield_single', 'monk_buff_damage'];
const CAST_STATES = new Set<PlayerActionState>(['shoot', ...MONK_SKILLS]);

export class MonkPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'monk';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly supportHandlers: MonkSupportHandlers;
  private readonly s: HeroActorState;
  private hasActiveEnemies = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, groundY: number, spawnX: number, supportHandlers: MonkSupportHandlers, id = 'main_monk_1', slotId: HeroSlotId = 'wall') {
    this.id = id; this.slotId = slotId; this.bus = bus; this.supportHandlers = supportHandlers;
    this.s = createHeroActorState({
      id, heroClass: 'monk', slotId, spawnX, groundY, facing: runtimeConfig.monk.facing as -1 | 1,
      maxHp: runtimeConfig.monk.maxHp, expBase: runtimeConfig.monk.expBase ?? 100, spriteScale: runtimeConfig.monk.spriteScale,
      aimOffsetX: -180, aimOffsetY: 90,
      cooldowns: { monk_heal_single: 0, monk_shield_single: 0, monk_buff_damage: 0, monk_heal_all: 0, monk_revive: 0 },
    });
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onAction: (action) => this.triggerAction(action),
      onToggleAutoFire: (en) => { this.s.autoFire = en; }, onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => {
        if (!this.getClipMeta(clip)) return;
        this.s.state = clip; this.s.frameIndex = fi ?? 0; this.s.frameTimer = 0;
        this.s.releaseFiredForClip = false; this.s.lockedFrame = typeof fi === 'number' ? fi : null;
        this.emitStateChanged();
      },
      onTargetsUpdated: (t) => { this.hasActiveEnemies = t.length > 0; },
      onBossesUpdated: (t) => { if (t.length > 0) this.hasActiveEnemies = true; },
      onSettingsUpdated: () => {
        const nextMax = Math.max(1, Math.round(getEffectiveHeroMaxHp('monk') * (1 + (this.s.level - 1) * 0.1)));
        this.s.maxHp = nextMax; this.s.maxShield = nextMax;
        this.s.hp = Math.min(nextMax, this.s.hp); this.s.shield = Math.min(nextMax, this.s.shield);
        this.emitStateChanged();
      },
    });
  }

  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  setFocused(focused: boolean): void { setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { this.slotId = slotId; this.s.slotId = slotId; this.s.x = x; this.s.groundY = y; this.s.y = y; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { return upgradeHeroPersonalPassive(this.s, id); }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => { if (this.s.isFocusedHero) this.emitStateChanged(); }); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => { if (this.s.isFocusedHero) this.emitStateChanged(); }); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.monk.skills, k); }
  applyPhaseShield(f: number): void { applyHeroShieldFraction(this.s, f); }
  applyPhaseHeal(f: number): void { applyHeroHealFraction(this.s, f); }
  applyFlatHeal(a: number): number { return applyHeroFlatHeal(this.s, a); }
  applyFlatShield(a: number): number { return applyHeroFlatShield(this.s, a); }
  applyTimedShield(a: number, d: number): number { if (a <= 0 || d <= 0) return 0; const r = this.s.buffs.applyTimedShield(a, d, this.s.shield, this.s.maxShield); this.s.shield = r.nextShield; this.emitStateChanged(); return r.added; }
  applyHealOverTime(h: number, d: number): void { if (h > 0 && d > 0) { this.s.buffs.applyHealOverTime(h, d); this.emitStateChanged(); } }
  isAlive(): boolean { return this.s.hp > 0; }
  takeDamage(_damage: number, _damageType?: DamageType) { return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0, dodged: false }; }

  triggerAction(action: PlayerActionState): void {
    if (this.s.hp <= 0) return;
    const picked = action === 'shoot' ? MONK_SKILLS.find((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0.05) ?? null : action;
    if (!picked) return;
    if (picked === 'hurt' || picked === 'death' || picked === 'idle') { this.enterState(picked); return; }
    if (!CAST_STATES.has(picked) || !this.isSkillEnabled(picked)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[picked] ?? 0) > 0.05 && !bypassCd) return;
    if (CAST_STATES.has(this.s.state) && !bypassCd) return;
    this.enterState(picked);
  }

  private enterState(next: PlayerActionState): void {
    this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.s.lockedFrame = null;
    if (this.s.isFocusedHero) this.emitStateChanged();
  }

  private fireSupportRelease(skill: MonkSkillId): void {
    const cfg = runtimeConfig.monk;
    const skillCfg = cfg.skills[skill];
    if (skillCfg) this.s.cooldowns[skill] = this.s.noCooldown && this.s.isFocusedHero ? 0 : Math.max(0.2, skillCfg.cooldown);
    const skillLevel = this.s.skillLevels[skill] ?? 1;
    const levelMult = 1 + (this.s.level - 1) * 0.1;
    const passiveMult = 1 + (this.s.personalPassives.damage ?? 0) * ((runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100);
    const power = Math.max(1, Math.round(getEffectiveHeroBaseDamage('monk') * ((skillCfg?.damagePercent ?? 100) / 100) * levelMult * passiveMult * getSkillLevelMultiplier(skillLevel)));
    const defaultDur = skill === 'monk_revive' ? 3.0 : skill === 'monk_shield_single' || skill === 'monk_heal_all' ? 5.0 : 8.0;
    const buffPercent = scaleSkillIntStat(skillCfg?.buffPercent ?? 35, skillLevel) ?? 35;
    const buffDuration = scaleSkillDurationStat(skillCfg?.buffDuration ?? defaultDur, skillLevel) ?? defaultDur;
    const reviveHpPercent = Math.min(100, Math.round(50 * getSkillLevelMultiplier(skillLevel)));
    const targets = this.supportHandlers.executeSupportSkill({ casterId: this.id, skill, power, buffPercent, buffDuration, reviveHpPercent });
    if (targets.length > 0) {
      this.bus.emit('monk:support_cast', { casterId: this.id, skill, targets });
      applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount: Math.max(1, Math.round(12 * this.s.expMultiplier)), growthPercent: cfg.expGrowthPercent ?? 10, baseMaxHpForScaling: cfg.maxHp });
    } else if (skill === 'monk_revive') this.s.cooldowns[skill] = 0;
    if (this.s.isFocusedHero) this.emitStateChanged();
  }

  update(dt: number): void {
    stepHeroBuffUpdate(this.bus, this.id, this.s.x, this.s.groundY, dt, this.s, () => this.emitStateChanged());
    tickHeroCooldowns(this.s.cooldowns, dt, 1 + (this.s.personalPassives.speed ?? 0) * ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100));
    if (this.s.paused || this.s.lockedFrame !== null) return;
    if ((this.s.autoFire || !this.s.isFocusedHero) && this.s.state === 'idle') {
      for (const skill of MONK_SKILLS) {
        if (this.isSkillEnabled(skill) && (this.s.cooldowns[skill] ?? 0) <= 0.05 && this.supportHandlers.shouldAutoCast(skill, this.hasActiveEnemies)) {
          if (!rollAutoSkillMisfire(this.s, skill, runtimeConfig.monk.skills, 0.2)) this.enterState(skill);
          break;
        }
      }
    }
    const step = advanceClipFrames({ clip: this.getClipMeta(this.s.state), dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer, releaseFiredForClip: this.s.releaseFiredForClip, speedMult: 1, onRelease: () => { if (MONK_SKILLS.includes(this.s.state as MonkSkillId)) this.fireSupportRelease(this.s.state as MonkSkillId); }, onFinishNonLoop: () => this.enterState('idle') });
    if (!step.finished) { this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip; if (this.s.isFocusedHero) this.emitStateChanged(); }
  }

  resetProgress(): void {
    const cfg = runtimeConfig.monk;
    this.s.level = 1; this.s.exp = 0; this.s.expToNextLevel = cfg.expBase ?? 100; this.s.maxHp = cfg.maxHp; this.s.hp = cfg.maxHp; this.s.shield = 0; this.s.maxShield = cfg.maxHp;
    this.s.buffs.reset(); this.s.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 }; this.s.skillLevels = createInitialHeroSkillLevels('monk'); clearCooldownMap(this.s.cooldowns); this.enterState('idle');
  }
  revive(): void { this.s.hp = this.s.maxHp; this.s.buffs.reset(); this.enterState('idle'); }
  getSummary(): HeroSummary { return buildHeroSummary(this.s, false); }
  getSnapshot(): PlayerSnapshot { return buildHeroSnapshot(this.s); }
  restoreSaveState(d: SavedHeroState): void { restoreHeroActorSaveState(this.s, d, (st) => this.enterState(st), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { return (monkAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ?? monkAnimationsData.animations.idle; } private emitStateChanged(): void { emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length); }
}
