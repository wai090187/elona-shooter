import gunnerAnimationsData from './gunner_animations.json';
import { getEffectiveHeroMagSize, getEffectiveHeroMaxHp, getEffectiveHeroReloadTime, getEffectiveHeroSkillCooldown } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState, TargetSnapshot } from '../../shared/types';
import { applyGunnerRecoil, fireGunnerSkillProjectiles, getGunnerEffectiveNormalRange } from './gunner_combat';
import { stepMageCastPhase } from './mage_combat';
import { applyPreviewClipState, createHeroActorState, syncHeroSettingsMaxHp, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, resetHeroBase, reviveHeroBase, setHeroFocusedState, setHeroSkillEnabled, triggerHeroDeathAction, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, selectRangedAutoTarget, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroDamage, applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { tryAutoSkillWithFallback } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import type { SavedHeroState } from '../../shared/save_types'; import { restoreHeroActorSaveState } from './shared/hero_save_ops'; import type { PlayerSnapshot } from './shared/player_snapshot';

const ATTACK_STATES = new Set<PlayerActionState>(['shoot', 'gun_pierce_recoil', 'gun_grenade_trio', 'gun_shotgun', 'gun_flamethrower', 'gun_gravity_cannon']);
const AUTO_SKILLS: readonly PlayerActionState[] = ['gun_pierce_recoil', 'gun_grenade_trio', 'gun_shotgun', 'gun_flamethrower', 'gun_gravity_cannon'];

export class GunnerPlayer {
  readonly id: string; readonly heroClass: HeroClass = 'gunner'; readonly usesAmmo = true; slotId: HeroSlotId;
  private readonly bus: EventBus; private readonly stageWidth: number; private readonly s: HeroActorState;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number, groundY: number, spawnX: number, id = 'main_gunner_1', slotId: HeroSlotId = 'ground_1') {
    this.id = id; this.slotId = slotId; this.bus = bus; this.stageWidth = stageWidth > 0 ? stageWidth : 1120;
    this.s = createHeroActorState({
      id, heroClass: 'gunner', slotId, usesAmmo: true, spawnX, groundY, facing: runtimeConfig.gunner.facing as -1 | 1,
      maxHp: runtimeConfig.gunner.maxHp, expBase: runtimeConfig.gunner.expBase ?? 100, spriteScale: runtimeConfig.gunner.spriteScale,
      ammo: runtimeConfig.gunner.magSize ?? 30, reloadTotal: runtimeConfig.gunner.reloadTime ?? 4,
      cooldowns: { shoot: 0, gun_pierce_recoil: 0, gun_grenade_trio: 0, gun_shotgun: 0, gun_flamethrower: 0, gun_gravity_cannon: 0 },
    });
    this.s.castTotal = 0; this.s.castRemaining = 0;
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onAction: (action) => this.triggerAction(action, 'manual'),
      onRevive: () => this.revive(), onToggleAutoFire: (en) => { this.s.autoFire = en; }, onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => applyPreviewClipState(this.s, clip, fi, (st) => this.getClipMeta(st), (n, f) => this.enterState(n, f), () => this.emitStateChanged()),
      onTargetsUpdated: (t) => { this.s.enemyTargets = t; this.s.activeTargets = [...t, ...this.s.bossTargets]; },
      onBossesUpdated: (t) => { this.s.bossTargets = t; this.s.activeTargets = [...this.s.enemyTargets, ...t]; },
      onKillReward: (score) => this.gainExp(Math.ceil(Math.ceil(score / 10) * this.s.expMultiplier)),
      onSettingsUpdated: () => {
        syncHeroSettingsMaxHp(this.s, getEffectiveHeroMaxHp('gunner'), runtimeConfig.gunner.expBase ?? 100);
        this.s.maxAmmo = this.getMaxAmmo(); this.s.reloadTotal = this.getReloadDuration();
        this.s.ammo = Math.min(this.s.ammo, this.s.maxAmmo); this.emitStateChanged();
      },
    });
  }

  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  getMaxAmmo(): number { return Math.round(getEffectiveHeroMagSize('gunner') * (1 + ((runtimeConfig.passives.personal.ammo.stepPercent ?? 10) / 100) * this.s.personalPassives.ammo)); }
  getReloadDuration(): number { return getEffectiveHeroReloadTime('gunner') / (1 + ((runtimeConfig.passives.personal.reloading.stepPercent ?? 10) / 100) * this.s.personalPassives.reloading); }
  getNormalRange(): number { return getGunnerEffectiveNormalRange(this.s.level, this.stageWidth); }
  setFocused(focused: boolean): void { setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { this.slotId = slotId; this.s.slotId = slotId; this.s.spawnX = x; this.s.groundY = y; this.s.x = x; this.s.y = y; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { const p = this.getMaxAmmo(); if (!upgradeHeroPersonalPassive(this.s, id)) return false; this.s.maxAmmo = this.getMaxAmmo(); if (id === 'ammo') this.s.ammo += Math.max(0, this.s.maxAmmo - p); this.emitStateChanged(); return true; }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => this.emitStateChanged()); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => this.emitStateChanged()); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.gunner.skills, k); }
  applyPhaseHeal(f: number): void { if (applyHeroHealFraction(this.s, f)) this.emitStateChanged(); }
  applyPhaseShield(f: number): void { if (applyHeroShieldFraction(this.s, f)) this.emitStateChanged(); }
  applyFlatHeal(a: number): number { const h = applyHeroFlatHeal(this.s, a); if (h > 0) this.emitStateChanged(); return h; }
  applyFlatShield(a: number): number { const sh = applyHeroFlatShield(this.s, a); if (sh > 0) this.emitStateChanged(); return sh; }
  applyTimedShield(a: number, d: number): number { if (this.s.hp <= 0 || a <= 0 || d <= 0) return 0; const r = this.s.buffs.applyTimedShield(a, d, this.s.shield, this.s.maxShield); this.s.shield = r.nextShield; this.emitStateChanged(); return r.added; }
  applyHealOverTime(h: number, d: number): void { if (this.s.hp > 0 && h > 0 && d > 0) { this.s.buffs.applyHealOverTime(h, d); this.emitStateChanged(); } }
  applyDamageBuff(p: number, d: number): void { if (this.s.hp > 0 && p > 0 && d > 0) { this.s.buffs.applyDamageBuff(p, d); this.emitStateChanged(); } }
  isAlive(): boolean { return this.s.hp > 0; }
  getSummary(): HeroSummary { this.s.maxAmmo = this.getMaxAmmo(); return buildHeroSummary(this.s, true); }
  getSnapshot(): PlayerSnapshot { this.s.maxAmmo = this.getMaxAmmo(); this.s.normalRange = this.getNormalRange(); return buildHeroSnapshot(this.s); }
  private selectAutoTarget(maxRange?: number): TargetSnapshot | null { return selectRangedAutoTarget({ x: this.s.x, y: this.s.y, slotId: this.s.slotId, activeTargets: this.s.activeTargets, maxRange }); }

  update(dt: number): void {
    if (this.s.paused) return;
    tickHeroCooldowns(this.s.cooldowns, dt);
    if (this.s.muzzleFlashTimer > 0) this.s.muzzleFlashTimer = Math.max(0, this.s.muzzleFlashTimer - dt);
    if (this.s.recoilOffsetX > 0) this.s.recoilOffsetX = Math.max(0, this.s.recoilOffsetX - 42 * dt);
    if (this.s.hitFlashTimer > 0) this.s.hitFlashTimer = Math.max(0, this.s.hitFlashTimer - dt);
    stepHeroBuffUpdate(this.bus, this.id, this.s.x, this.s.groundY, dt, this.s, () => this.emitStateChanged());
    if (this.s.hp <= 0 && this.s.reviveRemaining > 0) {
      this.s.reviveRemaining = Math.max(0, this.s.reviveRemaining - dt);
      if (this.s.reviveRemaining <= 0) { this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50); return; }
    }
    if (this.s.reloadRemaining > 0) {
      this.s.reloadRemaining = Math.max(0, this.s.reloadRemaining - dt);
      if (this.s.reloadRemaining <= 0) { this.s.ammo = this.getMaxAmmo(); if (this.s.state === 'reload') this.enterState('idle', true); else this.emitStateChanged(); }
      else if (this.s.state === 'idle') this.enterState('reload', true);
    }
    const canAuto = this.s.autoFire || !this.s.isFocusedHero;
    const isReady = (this.s.castRemaining ?? 0) <= 0 && (this.s.state === 'idle' || (this.s.state === 'shoot' && this.s.releaseFiredForClip));
    if (canAuto && this.s.hp > 0 && this.s.reloadRemaining <= 0 && isReady) {
      const ready = this.s.state === 'idle' && this.selectAutoTarget() !== null ? AUTO_SKILLS.filter((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0 && (!(runtimeConfig.gunner.skills[sk]?.ammoCost) || this.s.ammo >= (runtimeConfig.gunner.skills[sk]?.ammoCost ?? 0))) : [];
      tryAutoSkillWithFallback({ s: this.s, readySkills: ready, skillsCfg: runtimeConfig.gunner.skills, canShoot: this.selectAutoTarget(this.getNormalRange()) !== null, onTriggerSkill: (sk) => this.triggerAction(sk, 'auto'), onTriggerShoot: () => this.triggerAction('shoot', 'auto') });
    }
    this.advanceAnimation(dt);
  }

  takeDamage(damage: number, damageType: DamageType = 'slash') {
    const res = applyHeroDamage({ bus: this.bus, heroId: this.id, armorType: runtimeConfig.gunner.armorType, v: this.s, damage, damageType, onDied: () => { this.s.castRemaining = 0; this.s.castTotal = 0; this.enterState('death', true); } });
    if (res.hitFlashTimer) this.s.hitFlashTimer = res.hitFlashTimer;
    this.emitStateChanged();
    return { mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage, dodged: res.dodged };
  }
  private gainExp(amount: number): void { if (applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount, growthPercent: runtimeConfig.gunner.expGrowthPercent ?? 10 })) this.emitStateChanged(); }
  resetProgress(): void { resetHeroBase(this.s, runtimeConfig.gunner.expBase ?? 100, () => this.revive()); }
  revive(hpPercent = 100): void { this.s.castRemaining = 0; this.s.castTotal = 0; this.s.ammo = this.getMaxAmmo(); this.s.reloadRemaining = 0; this.s.recoilOffsetX = 0; reviveHeroBase(this.bus, this.s, hpPercent, () => this.enterState('idle', true), () => this.emitStateChanged()); }

  triggerAction(action: PlayerActionState, aimMode: 'manual' | 'auto' = 'manual'): void {
    if (action === 'death') { this.s.castRemaining = 0; this.s.castTotal = 0; triggerHeroDeathAction(this.bus, this.s, () => this.enterState('death', true), () => this.emitStateChanged()); return; }
    if (this.s.hp <= 0) return;
    if ((this.s.castRemaining ?? 0) > 0 && action !== 'hurt' && action !== 'idle') return;
    const skillConfig = runtimeConfig.gunner.skills[action];
    if (!skillConfig) { if (action === 'hurt' || action === 'reload' || action === 'idle' || action === 'move') { this.s.castRemaining = 0; this.s.castTotal = 0; this.enterState(action, true); } return; }
    if (!this.isSkillEnabled(action)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[action] ?? 0) > 0 && !this.s.paused && !bypassCd) return;
    if (skillConfig.ammoCost && skillConfig.ammoCost > 0) {
      if (this.s.reloadRemaining > 0) return;
      if (this.s.ammo < skillConfig.ammoCost) { this.startReload(); return; }
      this.s.ammo -= skillConfig.ammoCost;
      if (this.s.ammo <= 0) this.startReload();
    }
    const castTime = skillConfig.castTime ?? 0;
    this.s.castTotal = castTime; this.s.castRemaining = castTime;
    this.s.cooldowns[action] = bypassCd ? 0 : getEffectiveHeroSkillCooldown('gunner', action, skillConfig.cooldown) / (1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed);
    this.s.pendingAimMode = aimMode; this.s.lockedFrame = null; this.enterState(action, true);
  }

  private startReload(): void { if (this.s.reloadRemaining <= 0) { this.s.reloadTotal = this.getReloadDuration(); this.s.reloadRemaining = this.s.reloadTotal; this.bus.emit('player:reloading', { heroId: this.id, duration: this.s.reloadTotal }); this.emitStateChanged(); } }
  private enterState(next: PlayerActionState, force = false): void { if (!force && this.s.state === next) return; this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.emitStateChanged(); }
  private fireCurrentSkill(clip: AnimationClipMeta): void { const cfg = runtimeConfig.gunner.skills[this.s.state]; if (cfg) { applyGunnerRecoil(this.s); fireGunnerSkillProjectiles({ bus: this.bus, s: this.s, action: this.s.state, skillConfig: cfg, clip, normalRange: this.getNormalRange(), selectTarget: (r) => this.selectAutoTarget(r) }); } }
  private advanceAnimation(dt: number): void {
    if (this.s.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.s.state); const speedMult = ATTACK_STATES.has(this.s.state) ? 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed : 1;
    if (stepMageCastPhase(this.s, clip, dt, 1 / Math.max(1, clip.fps * speedMult), () => this.fireCurrentSkill(clip), () => this.emitStateChanged())) return;
    const step = advanceClipFrames({ clip, dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer, releaseFiredForClip: this.s.releaseFiredForClip, speedMult, onRelease: (c) => this.fireCurrentSkill(c), onFinishNonLoop: () => this.enterState(this.s.reloadRemaining > 0 ? 'reload' : 'idle', true) });
    if (!step.finished) { this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip; if (step.changed) this.emitStateChanged(); }
  }
  restoreSaveState(d: SavedHeroState): void { this.s.castRemaining = 0; this.s.castTotal = 0; restoreHeroActorSaveState(this.s, d, (st, f) => this.enterState(st, f), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { const a = gunnerAnimationsData.animations as Record<string, AnimationClipMeta>; return state === 'gun_gravity_cannon' ? a.gun_bazooka : a[state] ?? a.idle; }
  private emitStateChanged(): void { if (this.s.isFocusedHero) { this.s.maxAmmo = this.getMaxAmmo(); emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length); } }
}
