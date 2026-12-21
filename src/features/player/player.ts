import animationsData from './animations.json';
import { getEffectiveHeroMaxHp, getEffectiveHeroSkillCooldown } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState, TargetSnapshot } from '../../shared/types';
import { spawnArcherProjectile } from './archer_combat';
import { applyPreviewClipState, createHeroActorState, syncHeroSettingsMaxHp, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, resetHeroBase, reviveHeroBase, setHeroFocusedState, setHeroSkillEnabled, stepHeroVerticalPhysics, triggerHeroDeathAction, tryHeroJump, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, selectRangedAutoTarget, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroDamage, applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { tryAutoSkillWithFallback } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import type { SavedHeroState } from '../../shared/save_types'; import { restoreHeroActorSaveState } from './shared/hero_save_ops'; import type { PlayerSnapshot } from './shared/player_snapshot'; export type { PlayerSnapshot };
const ATTACK_STATES = new Set<PlayerActionState>(['shoot', 'skill_ice_pierce', 'skill_ice_rain', 'skill_fire_phoenix', 'skill_wind_volley', 'skill_light_beam']);
const AUTO_SKILLS: readonly PlayerActionState[] = ['skill_ice_pierce', 'skill_ice_rain', 'skill_fire_phoenix', 'skill_wind_volley', 'skill_light_beam'];

export class ArcherPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'archer';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly s: HeroActorState;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, _stageWidth: number, groundY: number, spawnX: number, id = 'main_archer_1', slotId: HeroSlotId = 'ground_0', managedBySquad = false) {
    this.id = id;
    this.slotId = slotId;
    this.bus = bus;
    const focused = !managedBySquad;
    this.s = createHeroActorState({
      id, heroClass: 'archer', slotId, spawnX, groundY, facing: runtimeConfig.archer.facing as -1 | 1,
      maxHp: runtimeConfig.archer.maxHp, expBase: runtimeConfig.archer.expBase ?? 100, spriteScale: runtimeConfig.archer.spriteScale,
      isFocusedHero: focused,
      cooldowns: { shoot: 0, skill_ice_pierce: 0, skill_ice_rain: 0, skill_fire_phoenix: 0, skill_wind_volley: 0, skill_light_beam: 0 },
    });
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onAction: (action) => { this.s.pendingAimMode = 'manual'; this.triggerAction(action); },
      onJump: () => tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.archer.jumpVelocity ?? 680, () => this.enterState('jump')),
      onRevive: () => this.revive(),
      onToggleAutoFire: (en) => { this.s.autoFire = en; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => applyPreviewClipState(this.s, clip, fi, (st) => this.getClipMeta(st), (n, f) => this.enterState(n, f), () => this.emitStateChanged()),
      onTargetsUpdated: (t) => { this.s.enemyTargets = t; this.s.activeTargets = [...t, ...this.s.bossTargets]; },
      onBossesUpdated: (t) => { this.s.bossTargets = t; this.s.activeTargets = [...this.s.enemyTargets, ...t]; },
      onKillReward: (score) => this.gainExp(Math.ceil(Math.ceil(score / 10) * this.s.expMultiplier)),
      onSettingsUpdated: () => { syncHeroSettingsMaxHp(this.s, getEffectiveHeroMaxHp('archer'), runtimeConfig.archer.expBase ?? 100); this.emitStateChanged(); },
      onDirectDamage: managedBySquad ? undefined : (d, dt) => this.takeDamage(d, dt),
      onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
    });
    if (this.s.isFocusedHero) this.emitStateChanged();
  }

  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  setFocused(focused: boolean): void { setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { this.slotId = slotId; this.s.slotId = slotId; this.s.spawnX = x; this.s.groundY = y; this.s.x = x; if (this.s.vy === 0) this.s.y = y; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { return upgradeHeroPersonalPassive(this.s, id, () => this.emitStateChanged()); }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => this.emitStateChanged()); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => this.emitStateChanged()); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.archer.skills, k); }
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
  getNormalRange(): number { return Math.max(80, runtimeConfig.archer.normalRange ?? 1150); }
  private selectAutoTarget(maxRange?: number): TargetSnapshot | null { return selectRangedAutoTarget({ x: this.s.x, y: this.s.y, slotId: this.s.slotId, activeTargets: this.s.activeTargets, maxRange }); }

  update(dt: number): void {
    if (this.s.paused) return;
    tickHeroCooldowns(this.s.cooldowns, dt);
    if (this.s.muzzleFlashTimer > 0) this.s.muzzleFlashTimer = Math.max(0, this.s.muzzleFlashTimer - dt);
    if (this.s.hitFlashTimer > 0) this.s.hitFlashTimer = Math.max(0, this.s.hitFlashTimer - dt);
    stepHeroBuffUpdate(this.bus, this.id, this.s.x, this.s.groundY, dt, this.s, () => this.emitStateChanged());
    if (stepHeroVerticalPhysics(this.s, dt, runtimeConfig.archer.gravity ?? 1950, () => this.enterState('idle'))) {
      this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50);
      return;
    }
    const canAuto = this.s.autoFire || !this.s.isFocusedHero;
    if (canAuto && this.s.state === 'idle' && this.s.hp > 0 && this.s.y >= this.s.groundY && this.selectAutoTarget() !== null) {
      const ready = AUTO_SKILLS.filter((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0);
      tryAutoSkillWithFallback({
        s: this.s, readySkills: ready, skillsCfg: runtimeConfig.archer.skills, canShoot: this.selectAutoTarget(this.getNormalRange()) !== null,
        onTriggerSkill: (sk) => { this.s.pendingAimMode = 'auto'; this.triggerAction(sk); },
        onTriggerShoot: () => { this.s.pendingAimMode = 'auto'; this.triggerAction('shoot'); },
      });
    }
    this.advanceAnimation(dt);
  }

  takeDamage(damage: number, damageType: DamageType = 'slash') {
    const res = applyHeroDamage({ bus: this.bus, heroId: this.id, armorType: runtimeConfig.archer.armorType, v: this.s, damage, damageType, onDied: () => this.enterState('death', true) });
    if (res.hitFlashTimer) this.s.hitFlashTimer = res.hitFlashTimer;
    this.emitStateChanged();
    return { mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage, dodged: res.dodged };
  }
  private gainExp(amount: number): void {
    if (applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount, growthPercent: runtimeConfig.archer.expGrowthPercent ?? 10 })) this.emitStateChanged();
  }
  resetProgress(): void { resetHeroBase(this.s, runtimeConfig.archer.expBase ?? 100, () => this.revive()); }
  revive(hpPercent = 100): void { reviveHeroBase(this.bus, this.s, hpPercent, () => this.enterState('idle', true), () => this.emitStateChanged()); }

  triggerAction(action: PlayerActionState): void {
    if (action === 'death') { triggerHeroDeathAction(this.bus, this.s, () => this.enterState('death', true), () => this.emitStateChanged()); return; }
    if (this.s.hp <= 0) return;
    if (action === 'jump') { tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.archer.jumpVelocity ?? 680, () => this.enterState('jump')); return; }
    if (action === 'hurt' || action === 'idle' || action === 'move') { this.enterState(action, true); return; }
    const skillConfig = runtimeConfig.archer.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[action] ?? 0) > 0 && !this.s.paused && !bypassCd) return;
    const speedMult = 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed;
    this.s.cooldowns[action] = bypassCd ? 0 : getEffectiveHeroSkillCooldown('archer', action, skillConfig.cooldown) / speedMult;
    this.bus.emit('player:bow_draw', { action });
    this.s.lockedFrame = null;
    this.enterState(action, true);
  }

  private enterState(next: PlayerActionState, force = false): void {
    if (!force && this.s.state === next) return;
    this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.emitStateChanged();
  }
  private advanceAnimation(dt: number): void {
    if (this.s.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.s.state);
    const speedMult = ATTACK_STATES.has(this.s.state) ? 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed : 1;
    const step = advanceClipFrames({
      clip, dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer,
      releaseFiredForClip: this.s.releaseFiredForClip, speedMult,
      onRelease: (c) => spawnArcherProjectile(this.bus, this.s, c, this.getNormalRange(), () => this.selectAutoTarget()),
      onFinishNonLoop: () => this.enterState('idle', true),
    });
    if (!step.finished) { this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip; if (step.changed) this.emitStateChanged(); }
  }
  restoreSaveState(d: SavedHeroState): void { restoreHeroActorSaveState(this.s, d, (st, f) => this.enterState(st, f), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { return (animationsData.animations as Record<string, AnimationClipMeta>)[state] ?? animationsData.animations.idle; } private emitStateChanged(): void { if (this.s.isFocusedHero) emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length); }
}
