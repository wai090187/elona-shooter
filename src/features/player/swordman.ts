import swordmanAnimationsData from './swordman_animations.json';
import { getEffectiveHeroMaxHp, getEffectiveHeroMeleeRange, getEffectiveHeroMoveSpeed, getEffectiveHeroSkillCooldown } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState } from '../../shared/types';
import { executeSwordmanMeleeHit, flushSwordmanWaveSteps } from './swordman_combat';
import { getSwordmanTriggerRange, orientSwordmanBeforeStrike, stepSwordmanWindupTracking, SWORDMAN_MAX_ROW_DIFF } from './swordman_tracking';
import { applyPreviewClipState, createHeroActorState, syncHeroSettingsMaxHp, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, resetHeroBase, reviveHeroBase, setHeroFocusedState, setHeroSkillEnabled, stepHeroVerticalPhysics, triggerHeroDeathAction, tryHeroJump, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroDamage, applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { tryAutoSkillWithFallback } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import { clampMeleeX, clampMeleeY, findMeleeTargetInReach, getMeleeMinX, stepMeleeLocomotion, type MeleeLocomotionState } from './shared/melee_movement';
import type { SavedHeroState } from '../../shared/save_types'; import { restoreHeroActorSaveState } from './shared/hero_save_ops'; import type { PlayerSnapshot } from './shared/player_snapshot';

const ATTACK_STATES = new Set<PlayerActionState>(['shoot', 'sword_fire', 'sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar']);
const AUTO_SKILLS: readonly PlayerActionState[] = ['sword_fire', 'sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar'];

export class SwordmanPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'swordman';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly s: HeroActorState;
  private comboStepFired = 0;
  private moveAxisX: -1 | 0 | 1 = 0;
  private moveAxisY: -1 | 0 | 1 = 0;
  private manualMoveTarget: { x: number; y: number } | null = null;
  private pursuitTargetId: number | null = null;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, _stageWidth: number, groundY: number, spawnX: number, id = 'main_swordman_1', slotId: HeroSlotId = 'ground_0') {
    this.id = id; this.slotId = slotId; this.bus = bus;
    const cx = clampMeleeX(spawnX, getMeleeMinX('swordman')); const cy = clampMeleeY(groundY);
    this.s = createHeroActorState({
      id, heroClass: 'swordman', slotId, spawnX: cx, groundY: cy, facing: runtimeConfig.swordman.facing as -1 | 1,
      maxHp: runtimeConfig.swordman.maxHp, expBase: runtimeConfig.swordman.expBase ?? 100, spriteScale: runtimeConfig.swordman.spriteScale,
      aimOffsetX: -120, aimOffsetY: -24, cooldowns: { shoot: 0, sword_fire: 0, sword_tornado: 0, sword_lightning: 0, sword_wave: 0, sword_pillar: 0 },
    });
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onMoveAxis: (ax, ay) => { this.moveAxisX = ax; this.moveAxisY = ay; if (ax !== 0 || ay !== 0) this.manualMoveTarget = null; },
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onJump: () => tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.swordman.jumpVelocity ?? 360, () => this.enterState('jump')),
      onAction: (action) => this.triggerAction(action), onRevive: () => this.revive(), onToggleAutoFire: (en) => { this.s.autoFire = en; }, onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => applyPreviewClipState(this.s, clip, fi, (st) => this.getClipMeta(st), (n, f) => this.enterState(n, f), () => this.emitStateChanged()),
      onTargetsUpdated: (t) => { this.s.enemyTargets = t; this.s.activeTargets = [...t, ...this.s.bossTargets]; },
      onBossesUpdated: (t) => { this.s.bossTargets = t; this.s.activeTargets = [...this.s.enemyTargets, ...t]; },
      onKillReward: (score) => this.gainExp(Math.ceil(Math.ceil(score / 10) * this.s.expMultiplier)),
      onSettingsUpdated: () => { syncHeroSettingsMaxHp(this.s, getEffectiveHeroMaxHp('swordman'), runtimeConfig.swordman.expBase ?? 100); this.emitStateChanged(); },
    });
  }

  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  getMeleeRange(): number { return Math.max(30, getEffectiveHeroMeleeRange('swordman')); }
  setFocused(focused: boolean): void { if (!focused) { this.moveAxisX = 0; this.moveAxisY = 0; } setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { const cx = clampMeleeX(x, getMeleeMinX('swordman')); const cy = clampMeleeY(y); this.slotId = slotId; this.s.slotId = slotId; this.s.spawnX = cx; this.s.groundY = cy; this.s.x = cx; this.manualMoveTarget = null; if (this.s.vy === 0) this.s.y = cy; }
  moveTo(x: number, y: number): void { if (this.s.hp > 0) this.manualMoveTarget = { x: clampMeleeX(x, getMeleeMinX('swordman')), y: clampMeleeY(y) }; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { return upgradeHeroPersonalPassive(this.s, id, () => this.emitStateChanged()); }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => this.emitStateChanged()); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => this.emitStateChanged()); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.swordman.skills, k); }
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

  update(dt: number): void {
    if (this.s.paused) return;
    tickHeroCooldowns(this.s.cooldowns, dt);
    if (this.s.hitFlashTimer > 0) this.s.hitFlashTimer = Math.max(0, this.s.hitFlashTimer - dt);
    stepHeroBuffUpdate(this.bus, this.id, this.s.x, this.s.groundY, dt, this.s, () => this.emitStateChanged());
    if (stepHeroVerticalPhysics(this.s, dt, runtimeConfig.swordman.gravity ?? 1100, () => this.enterState('idle'))) { this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50); return; }
    if (this.s.hp > 0) {
      const speed = getEffectiveHeroMoveSpeed('swordman') * (1 + 0.03 * this.s.personalPassives.speed);
      const isAttacking = ATTACK_STATES.has(this.s.state);
      const meleeRange = this.getMeleeRange();
      const triggerRange = getSwordmanTriggerRange(meleeRange);
      const loco: MeleeLocomotionState = { x: this.s.x, y: this.s.y, groundY: this.s.groundY, vy: this.s.vy, facing: this.s.facing, state: this.s.state, moveAxisX: this.moveAxisX, moveAxisY: this.moveAxisY, manualMoveTarget: this.manualMoveTarget, pursuitTargetId: this.pursuitTargetId };
      const minX = getMeleeMinX('swordman'); const { isMoving } = stepMeleeLocomotion({ m: loco, dt, speed, meleeRange: triggerRange, autoFire: this.s.autoFire, isFocusedHero: this.s.isFocusedHero, isAttacking, activeTargets: this.s.activeTargets, maxVerticalDiff: SWORDMAN_MAX_ROW_DIFF, minX, minTargetX: minX });
      Object.assign(this.s, { x: loco.x, y: loco.y, groundY: loco.groundY, facing: loco.facing }); this.manualMoveTarget = loco.manualMoveTarget; this.pursuitTargetId = loco.pursuitTargetId;
      if (isAttacking) stepSwordmanWindupTracking(this.s, this.pursuitTargetId, meleeRange, speed, dt);
      if (!isAttacking && this.s.state !== 'jump' && this.s.state !== 'hurt') { if (isMoving && this.s.state !== 'move') this.enterState('move'); else if (!isMoving && this.s.state === 'move') this.enterState('idle'); }
      const meleeTarget = findMeleeTargetInReach(this.s.x, this.s.groundY, triggerRange, this.s.activeTargets, this.pursuitTargetId, SWORDMAN_MAX_ROW_DIFF);
      if ((this.s.autoFire || !this.s.isFocusedHero) && meleeTarget && !isAttacking && this.s.state !== 'jump' && this.s.y >= this.s.groundY) {
        this.s.facing = meleeTarget.x <= this.s.x ? -1 : 1;
        const ready = AUTO_SKILLS.filter((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0);
        tryAutoSkillWithFallback({ s: this.s, readySkills: ready, skillsCfg: runtimeConfig.swordman.skills, canShoot: true, onTriggerSkill: (sk) => this.triggerAction(sk), onTriggerShoot: () => this.triggerAction('shoot') });
      }
    }
    this.advanceAnimation(dt);
  }

  takeDamage(damage: number, damageType: DamageType = 'slash') {
    const res = applyHeroDamage({ bus: this.bus, heroId: this.id, armorType: runtimeConfig.swordman.armorType, v: this.s, damage, damageType, onDied: () => this.enterState('death', true) });
    if (res.hitFlashTimer) this.s.hitFlashTimer = res.hitFlashTimer;
    this.emitStateChanged();
    return { mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage, dodged: res.dodged };
  }
  private gainExp(amount: number): void { if (applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount, growthPercent: runtimeConfig.swordman.expGrowthPercent ?? 10 })) this.emitStateChanged(); }
  resetProgress(): void { resetHeroBase(this.s, runtimeConfig.swordman.expBase ?? 100, () => this.revive()); }
  revive(hpPercent = 100): void { this.manualMoveTarget = null; this.pursuitTargetId = null; reviveHeroBase(this.bus, this.s, hpPercent, () => this.enterState('idle', true), () => this.emitStateChanged()); }

  triggerAction(action: PlayerActionState): void {
    if (action === 'death') { triggerHeroDeathAction(this.bus, this.s, () => this.enterState('death', true), () => this.emitStateChanged()); return; }
    if (this.s.hp <= 0) return;
    if (action === 'jump') { tryHeroJump(this.s, ATTACK_STATES, runtimeConfig.swordman.jumpVelocity ?? 360, () => this.enterState('jump')); return; }
    if (action === 'hurt' || action === 'idle' || action === 'move') { this.enterState(action, true); return; }
    const skillConfig = runtimeConfig.swordman.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[action] ?? 0) > 0 && !this.s.paused && !bypassCd) return;
    this.s.cooldowns[action] = bypassCd ? 0 : getEffectiveHeroSkillCooldown('swordman', action, skillConfig.cooldown) / (1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed);
    this.s.lockedFrame = null; this.enterState(action, true);
  }

  private enterState(next: PlayerActionState, force = false): void { if (!force && this.s.state === next) return; this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.comboStepFired = 0; this.emitStateChanged(); }
  private advanceAnimation(dt: number): void {
    if (this.s.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.s.state);
    const speedMult = ATTACK_STATES.has(this.s.state) ? 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed : 1;
    const step = advanceClipFrames({
      clip, dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer,
      releaseFiredForClip: this.s.state === 'sword_wave' ? true : this.s.releaseFiredForClip, speedMult,
      onRelease: () => { if (this.s.state !== 'sword_wave') { orientSwordmanBeforeStrike(this.s, this.pursuitTargetId, this.getMeleeRange()); executeSwordmanMeleeHit(this.bus, this.s, this.getMeleeRange()); } },
      onFinishNonLoop: () => { if (this.s.state === 'sword_wave') { this.s.frameIndex = Math.max(0, clip.frames.length - 1); orientSwordmanBeforeStrike(this.s, this.pursuitTargetId, this.getMeleeRange()); this.comboStepFired = flushSwordmanWaveSteps(this.bus, this.s, clip, this.getMeleeRange(), this.comboStepFired); } this.enterState('idle', true); },
    });
    if (!step.finished) {
      this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip;
      if (this.s.state === 'sword_wave') { orientSwordmanBeforeStrike(this.s, this.pursuitTargetId, this.getMeleeRange()); this.comboStepFired = flushSwordmanWaveSteps(this.bus, this.s, clip, this.getMeleeRange(), this.comboStepFired); }
      if (step.changed) this.emitStateChanged();
    }
  }
  restoreSaveState(d: SavedHeroState): void { restoreHeroActorSaveState(this.s, d, (st, f) => this.enterState(st, f), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { return (swordmanAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ?? swordmanAnimationsData.animations.idle; } private emitStateChanged(): void { if (this.s.isFocusedHero) emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length); }
}
