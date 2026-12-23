import mageAnimationsData from './mage_animations.json';
import { getEffectiveHeroMaxHp, getEffectiveHeroSkillCooldown } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState, TargetSnapshot } from '../../shared/types';
import { fireMageSkillProjectiles, isGroundOnlyMageSkill, stepMageCastPhase } from './mage_combat';
import { applyPreviewClipState, createHeroActorState, syncHeroSettingsMaxHp, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, resetHeroBase, reviveHeroBase, setHeroFocusedState, setHeroSkillEnabled, stepHeroVerticalPhysics, triggerHeroDeathAction, tryHeroJump, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, selectRangedAutoTarget, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroDamage, applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { tryAutoSkillWithFallback } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import type { SavedHeroState } from '../../shared/save_types';
import { restoreHeroActorSaveState } from './shared/hero_save_ops';
import type { PlayerSnapshot } from './shared/player_snapshot';

const ATTACK_STATES = new Set<PlayerActionState>(['shoot', 'mage_beam', 'mage_lightning_chain', 'mage_frozen', 'mage_flame', 'mage_lightning_strike']);
const AUTO_SKILLS: readonly PlayerActionState[] = ['mage_beam', 'mage_lightning_chain', 'mage_frozen', 'mage_flame', 'mage_lightning_strike'];

export class MagePlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'mage';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly s: HeroActorState;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, _stageWidth: number, groundY: number, spawnX: number, id = 'main_mage_1', slotId: HeroSlotId = 'ground_0') {
    this.id = id; this.slotId = slotId; this.bus = bus;
    this.s = createHeroActorState({
      id, heroClass: 'mage', slotId, spawnX, groundY, facing: runtimeConfig.mage.facing as -1 | 1,
      maxHp: runtimeConfig.mage.maxHp, expBase: runtimeConfig.mage.expBase ?? 100, spriteScale: runtimeConfig.mage.spriteScale,
      cooldowns: { shoot: 0, mage_beam: 0, mage_lightning_chain: 0, mage_frozen: 0, mage_flame: 0, mage_lightning_strike: 0 },
    });
    this.s.castTotal = 0; this.s.castRemaining = 0;
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onAction: (action) => this.triggerAction(action, 'manual'),
      onJump: () => { if ((this.s.castRemaining ?? 0) <= 0) tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.mage.jumpVelocity ?? 360, () => this.enterState('jump')); },
      onRevive: () => this.revive(), onToggleAutoFire: (en) => { this.s.autoFire = en; }, onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => applyPreviewClipState(this.s, clip, fi, (st) => this.getClipMeta(st), (n, f) => this.enterState(n, f), () => this.emitStateChanged()),
      onTargetsUpdated: (t) => { this.s.enemyTargets = t; this.s.activeTargets = [...t, ...this.s.bossTargets]; },
      onBossesUpdated: (t) => { this.s.bossTargets = t; this.s.activeTargets = [...this.s.enemyTargets, ...t]; },
      onKillReward: (score) => this.gainExp(Math.ceil(Math.ceil(score / 10) * this.s.expMultiplier)),
      onSettingsUpdated: () => { syncHeroSettingsMaxHp(this.s, getEffectiveHeroMaxHp('mage'), runtimeConfig.mage.expBase ?? 100); this.emitStateChanged(); },
    });
  }

  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  getNormalRange(): number { return Math.max(80, runtimeConfig.mage.normalRange ?? 760); }
  setFocused(focused: boolean): void { setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { this.slotId = slotId; this.s.slotId = slotId; this.s.spawnX = x; this.s.groundY = y; this.s.x = x; if (this.s.vy === 0) this.s.y = y; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { return upgradeHeroPersonalPassive(this.s, id, () => this.emitStateChanged()); }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => this.emitStateChanged()); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => this.emitStateChanged()); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.mage.skills, k); }
  applyPhaseHeal(f: number): void { if (applyHeroHealFraction(this.s, f)) this.emitStateChanged(); }
  applyPhaseShield(f: number): void { if (applyHeroShieldFraction(this.s, f)) this.emitStateChanged(); }
  applyFlatHeal(a: number): number { const h = applyHeroFlatHeal(this.s, a); if (h > 0) this.emitStateChanged(); return h; }
  applyFlatShield(a: number): number { const sh = applyHeroFlatShield(this.s, a); if (sh > 0) this.emitStateChanged(); return sh; }
  applyTimedShield(a: number, d: number): number { if (this.s.hp <= 0 || a <= 0 || d <= 0) return 0; const r = this.s.buffs.applyTimedShield(a, d, this.s.shield, this.s.maxShield); this.s.shield = r.nextShield; this.emitStateChanged(); return r.added; }
  applyHealOverTime(h: number, d: number): void { if (this.s.hp > 0 && h > 0 && d > 0) { this.s.buffs.applyHealOverTime(h, d); this.emitStateChanged(); } }
  applyDamageBuff(p: number, d: number): void { if (this.s.hp > 0 && p > 0 && d > 0) { this.s.buffs.applyDamageBuff(p, d); this.emitStateChanged(); } }
  isAlive(): boolean { return this.s.hp > 0; }
  getSummary(): HeroSummary { return buildHeroSummary(this.s, true); }
  getSnapshot(): PlayerSnapshot { return buildHeroSnapshot(this.s); }
  private selectAutoTarget(maxRange?: number, groundOnly = false): TargetSnapshot | null { return selectRangedAutoTarget({ x: this.s.x, y: this.s.y, slotId: this.s.slotId, activeTargets: this.s.activeTargets, maxRange, groundOnly }); }

  update(dt: number): void {
    if (this.s.paused) return;
    tickHeroCooldowns(this.s.cooldowns, dt);
    if (this.s.hitFlashTimer > 0) this.s.hitFlashTimer = Math.max(0, this.s.hitFlashTimer - dt);
    stepHeroBuffUpdate(this.bus, this.id, this.s.x, this.s.groundY, dt, this.s, () => this.emitStateChanged());
    if (stepHeroVerticalPhysics(this.s, dt, runtimeConfig.mage.gravity ?? 1100, () => this.enterState('idle'))) {
      this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50); return;
    }
    const canAuto = this.s.autoFire || !this.s.isFocusedHero;
    if (canAuto && this.s.state === 'idle' && (this.s.castRemaining ?? 0) <= 0 && this.s.hp > 0 && this.s.y >= this.s.groundY && this.selectAutoTarget() !== null) {
      const hasGround = this.selectAutoTarget(undefined, true) !== null;
      const ready = AUTO_SKILLS.filter((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0 && (!isGroundOnlyMageSkill(sk) || hasGround));
      tryAutoSkillWithFallback({ s: this.s, readySkills: ready, skillsCfg: runtimeConfig.mage.skills, canShoot: this.selectAutoTarget(this.getNormalRange()) !== null, onTriggerSkill: (sk) => this.triggerAction(sk, 'auto'), onTriggerShoot: () => this.triggerAction('shoot', 'auto') });
    }
    this.advanceAnimation(dt);
  }

  takeDamage(damage: number, damageType: DamageType = 'slash') {
    const res = applyHeroDamage({ bus: this.bus, heroId: this.id, armorType: runtimeConfig.mage.armorType, v: this.s, damage, damageType, onDied: () => { this.s.castRemaining = 0; this.s.castTotal = 0; this.enterState('death', true); } });
    this.emitStateChanged();
    return { mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage, dodged: res.dodged };
  }
  private gainExp(amount: number): void { if (applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount, growthPercent: runtimeConfig.mage.expGrowthPercent ?? 10 })) this.emitStateChanged(); }
  resetProgress(): void { resetHeroBase(this.s, runtimeConfig.mage.expBase ?? 100, () => this.revive()); }
  revive(hpPercent = 100): void { this.s.castRemaining = 0; this.s.castTotal = 0; reviveHeroBase(this.bus, this.s, hpPercent, () => this.enterState('idle', true), () => this.emitStateChanged()); }

  triggerAction(action: PlayerActionState, aimMode: 'manual' | 'auto' = 'manual'): void {
    if (action === 'death') { triggerHeroDeathAction(this.bus, this.s, () => this.enterState('death', true), () => this.emitStateChanged()); return; }
    if (this.s.hp <= 0) return;
    if (action === 'jump') { if ((this.s.castRemaining ?? 0) <= 0) tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.mage.jumpVelocity ?? 360, () => this.enterState('jump')); return; }
    if (action === 'hurt' || action === 'idle' || action === 'move') { this.s.castRemaining = 0; this.s.castTotal = 0; this.enterState(action, true); return; }
    if ((this.s.castRemaining ?? 0) > 0) return;
    const skillConfig = runtimeConfig.mage.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[action] ?? 0) > 0 && !this.s.paused && !bypassCd) return;
    this.s.cooldowns[action] = bypassCd ? 0 : getEffectiveHeroSkillCooldown('mage', action, skillConfig.cooldown) / (1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed);
    const castTime = Math.max(0, skillConfig.castTime ?? 0);
    this.s.castTotal = castTime; this.s.castRemaining = castTime; this.s.pendingAimMode = aimMode; this.s.lockedFrame = null;
    const target = aimMode === 'auto' ? this.selectAutoTarget(action === 'shoot' ? this.getNormalRange() : undefined, isGroundOnlyMageSkill(action)) : null;
    this.s.facing = (target ? target.x : this.s.manualAimX) <= this.s.x ? -1 : 1;
    this.enterState(action, true);
  }

  private enterState(next: PlayerActionState, force = false): void { if (!force && this.s.state === next) return; this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.emitStateChanged(); }
  private advanceAnimation(dt: number): void {
    if (this.s.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.s.state);
    const speedMult = ATTACK_STATES.has(this.s.state) ? 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed : 1;
    const fire = (c: AnimationClipMeta) => fireMageSkillProjectiles(this.bus, this.s, c, this.getNormalRange(), (r, g) => this.selectAutoTarget(r, g));
    if (ATTACK_STATES.has(this.s.state) && stepMageCastPhase(this.s, clip, dt, 1 / (clip.fps * speedMult), () => fire(clip), () => this.emitStateChanged())) return;
    const step = advanceClipFrames({ clip, dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer, releaseFiredForClip: this.s.releaseFiredForClip, speedMult, onRelease: fire, onFinishNonLoop: () => this.enterState('idle', true) });
    if (!step.finished) { this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip; if (step.changed) this.emitStateChanged(); }
  }
  restoreSaveState(d: SavedHeroState): void { restoreHeroActorSaveState(this.s, d, (st, f) => this.enterState(st, f), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { return (mageAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ?? mageAnimationsData.animations.idle; }
  private emitStateChanged(): void { if (this.s.isFocusedHero) emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length); }
}
