import paladinAnimationsData from './paladin_animations.json';
import { getEffectiveHeroMaxHp, getEffectiveHeroMeleeRange, getEffectiveHeroMoveSpeed, getEffectiveHeroSkillCooldown } from '../../shared/hero_equipment';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EventBus } from '../../shared/event_bus';
import type { AnimationClipMeta, DamageType, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState } from '../../shared/types';
import { executePaladinSkillRelease, preparePaladinSpecialLaunch } from './paladin_skills';
import { PALADIN_ATTACK_STATES, PALADIN_AUTO_SKILLS } from './paladin_skill_effects';
import { applyPreviewClipState, createHeroActorState, syncHeroSettingsMaxHp, type HeroActorState } from './shared/hero_actor_state';
import { clearCooldownMap, isHeroSkillEnabled, resetHeroBase, reviveHeroBase, setHeroFocusedState, setHeroSkillEnabled, stepHeroVerticalPhysics, triggerHeroDeathAction, tryHeroJump, upgradeHeroPersonalPassive, upgradeHeroSkillLevel } from './shared/hero_base_ops';
import { advanceClipFrames, tickHeroCooldowns } from './shared/hero_clip_stepper';
import { applyHeroDamage, applyHeroExpGain, stepHeroBuffUpdate } from './shared/hero_lifecycle_ops';
import { applyHeroFlatHeal, applyHeroFlatShield, applyHeroHealFraction, applyHeroShieldFraction } from './shared/hero_heal_and_shield';
import { bindStandardHeroEvents } from './shared/hero_event_bindings';
import { rollAutoSkillMisfire, tryAutoSkillWithFallback } from './shared/hero_auto_skill';
import { buildHeroSnapshot, buildHeroSummary, emitHeroStateChanged } from './shared/hero_state_snapshots';
import { clampMeleeX, clampMeleeY, findMeleeTargetInReach, getMeleeMinX, selectMeleePursuitTarget, stepMeleeLocomotion, type MeleeLocomotionState } from './shared/melee_movement';
import type { SavedHeroState } from '../../shared/save_types'; import { restoreHeroActorSaveState } from './shared/hero_save_ops'; import type { PlayerSnapshot } from './shared/player_snapshot';

export class PaladinPlayer {
  readonly id: string;
  readonly heroClass: HeroClass = 'paladin';
  readonly usesAmmo = false;
  slotId: HeroSlotId;
  private readonly bus: EventBus;
  private readonly s: HeroActorState;
  private dash = { holyJumpVx: 0, pendingJumpDist: 0, bashRem: 0, bashVx: 0 };
  private move = { ax: 0 as -1 | 0 | 1, ay: 0 as -1 | 0 | 1, target: null as { x: number; y: number } | null, pursuitId: null as number | null };
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, _stageWidth: number, groundY: number, spawnX: number, id = 'main_paladin_1', slotId: HeroSlotId = 'ground_0') {
    this.id = id; this.slotId = slotId; this.bus = bus;
    const cx = clampMeleeX(spawnX, getMeleeMinX('paladin')); const cy = clampMeleeY(groundY);
    this.s = createHeroActorState({
      id, heroClass: 'paladin', slotId, spawnX: cx, groundY: cy, facing: runtimeConfig.paladin.facing as -1 | 1,
      maxHp: runtimeConfig.paladin.maxHp, expBase: runtimeConfig.paladin.expBase ?? 100, spriteScale: runtimeConfig.paladin.spriteScale,
      aimOffsetX: -120, aimOffsetY: -24, cooldowns: { shoot: 0, pala_earth_wave: 0, pala_shield: 0, pala_shield_bash: 0, pala_holy_jump: 0, pala_immortal: 0 },
    });
    this.unsubscribers = bindStandardHeroEvents(bus, {
      heroId: id, getIsFocused: () => this.s.isFocusedHero,
      onMoveAxis: (ax, ay) => { this.move.ax = ax; this.move.ay = ay; if (ax !== 0 || ay !== 0) this.move.target = null; },
      onAim: (x, y) => { this.s.manualAimX = x; this.s.manualAimY = y; this.s.aimX = x; this.s.aimY = y; },
      onJump: () => tryHeroJump(this.s, PALADIN_ATTACK_STATES, runtimeConfig.paladin.jumpVelocity ?? 350, () => this.enterState('jump')),
      onAction: (action) => this.triggerAction(action), onRevive: () => this.revive(), onToggleAutoFire: (en) => { this.s.autoFire = en; }, onTeamFocusUpdated: (r) => { this.s.teamFocusRank = r; },
      onToggleNoCooldown: (en) => { this.s.noCooldown = en; if (en && this.s.isFocusedHero) { clearCooldownMap(this.s.cooldowns); this.emitStateChanged(); } },
      onTogglePause: (p) => { this.s.paused = p; if (!p) this.s.lockedFrame = null; },
      onPreviewClip: (clip, fi) => applyPreviewClipState(this.s, clip, fi, (st) => this.getClipMeta(st), (n, f) => this.enterState(n, f), () => this.emitStateChanged()),
      onTargetsUpdated: (t) => { this.s.enemyTargets = t; this.s.activeTargets = [...t, ...this.s.bossTargets]; },
      onBossesUpdated: (t) => { this.s.bossTargets = t; this.s.activeTargets = [...this.s.enemyTargets, ...t]; },
      onKillReward: (score) => this.gainExp(Math.ceil(Math.ceil(score / 10) * this.s.expMultiplier)),
      onSettingsUpdated: () => { syncHeroSettingsMaxHp(this.s, getEffectiveHeroMaxHp('paladin'), runtimeConfig.paladin.expBase ?? 100); this.emitStateChanged(); },
    });
  }
  dispose(): void { for (const u of this.unsubscribers) u(); this.unsubscribers = []; }
  getMeleeRange(): number { return Math.max(30, getEffectiveHeroMeleeRange('paladin')); }
  setFocused(focused: boolean): void { if (!focused) { this.move.ax = 0; this.move.ay = 0; } setHeroFocusedState(this.s, focused, () => this.emitStateChanged()); }
  setPosition(slotId: HeroSlotId, x: number, y: number): void { const cx = clampMeleeX(x, getMeleeMinX('paladin')); const cy = clampMeleeY(y); this.slotId = slotId; this.s.slotId = slotId; this.s.spawnX = cx; this.s.groundY = cy; this.s.x = cx; this.move.target = null; if (this.s.vy === 0) this.s.y = cy; }
  moveTo(x: number, y: number): void { if (this.s.hp > 0) this.move.target = { x: clampMeleeX(x, getMeleeMinX('paladin')), y: clampMeleeY(y) }; }
  setExpMultiplier(mult: number): void { this.s.expMultiplier = Math.max(1, mult); }
  upgradePersonalPassive(id: PersonalPassiveId): boolean { return upgradeHeroPersonalPassive(this.s, id, () => this.emitStateChanged()); }
  upgradeSkillLevel(k: string): boolean { return upgradeHeroSkillLevel(this.s, k, () => this.emitStateChanged()); }
  setSkillEnabled(k: string, en: boolean): void { setHeroSkillEnabled(this.s, k, en, () => this.emitStateChanged()); }
  isSkillEnabled(k: string): boolean { return isHeroSkillEnabled(this.s, runtimeConfig.paladin.skills, k); }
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
    if (this.dash.bashRem > 0 && this.s.state === 'pala_shield_bash') { const sd = Math.min(dt, this.dash.bashRem); this.dash.bashRem = Math.max(0, this.dash.bashRem - sd); this.s.x = clampMeleeX(this.s.x + this.dash.bashVx * sd, getMeleeMinX('paladin')); }
    if (this.dash.holyJumpVx !== 0 && (this.s.y < this.s.groundY || this.s.vy < 0)) this.s.x = clampMeleeX(this.s.x + this.dash.holyJumpVx * dt, getMeleeMinX('paladin'));
    if (stepHeroVerticalPhysics(this.s, dt, runtimeConfig.paladin.gravity ?? 1100, () => this.enterState('idle'), () => { this.dash.holyJumpVx = 0; })) { this.revive(runtimeConfig.progression.heroReviveHpPercent ?? 50); return; }
    if (this.s.hp > 0) {
      const isAttacking = PALADIN_ATTACK_STATES.has(this.s.state);
      const loco: MeleeLocomotionState = { x: this.s.x, y: this.s.y, groundY: this.s.groundY, vy: this.s.vy, facing: this.s.facing, state: this.s.state, moveAxisX: this.move.ax, moveAxisY: this.move.ay, manualMoveTarget: this.move.target, pursuitTargetId: this.move.pursuitId };
      const minX = getMeleeMinX('paladin'); const { isMoving } = stepMeleeLocomotion({ m: loco, dt, speed: getEffectiveHeroMoveSpeed('paladin') * (1 + 0.03 * this.s.personalPassives.speed), meleeRange: this.getMeleeRange(), autoFire: this.s.autoFire, isFocusedHero: this.s.isFocusedHero, isAttacking, activeTargets: this.s.activeTargets, minX, minTargetX: minX });
      Object.assign(this.s, { x: loco.x, y: loco.y, groundY: loco.groundY, facing: loco.facing }); this.move.target = loco.manualMoveTarget; this.move.pursuitId = loco.pursuitTargetId;
      if (!isAttacking && this.s.state !== 'jump' && this.s.state !== 'hurt') { if (isMoving && this.s.state !== 'move') this.enterState('move'); else if (!isMoving && this.s.state === 'move') this.enterState('idle'); }
      const meleeTarget = findMeleeTargetInReach(this.s.x, this.s.groundY, this.getMeleeRange(), this.s.activeTargets, this.move.pursuitId);
      const pursuit = selectMeleePursuitTarget(this.s.x, this.s.groundY, this.s.activeTargets, this.move.pursuitId).target;
      if ((this.s.autoFire || !this.s.isFocusedHero) && !isAttacking && this.s.state !== 'jump' && this.s.y >= this.s.groundY) {
        if (meleeTarget) {
          this.s.facing = meleeTarget.x <= this.s.x ? -1 : 1;
          const ready = PALADIN_AUTO_SKILLS.filter((sk) => this.isSkillEnabled(sk) && (this.s.cooldowns[sk] ?? 0) <= 0);
          tryAutoSkillWithFallback({ s: this.s, readySkills: ready, skillsCfg: runtimeConfig.paladin.skills, canShoot: true, onTriggerSkill: (sk) => this.triggerAction(sk), onTriggerShoot: () => this.triggerAction('shoot') });
        } else if (pursuit && this.isSkillEnabled('pala_earth_wave') && this.s.cooldowns.pala_earth_wave <= 0 && Math.abs(pursuit.x - this.s.x) <= 280 && Math.abs(pursuit.y - this.s.groundY) <= 50) {
          this.s.facing = pursuit.x <= this.s.x ? -1 : 1;
          if (!rollAutoSkillMisfire(this.s, 'pala_earth_wave', runtimeConfig.paladin.skills)) this.triggerAction('pala_earth_wave');
        }
      }
    }
    this.advanceAnimation(dt);
  }
  takeDamage(damage: number, damageType: DamageType = 'slash') {
    const res = applyHeroDamage({ bus: this.bus, heroId: this.id, armorType: runtimeConfig.paladin.armorType, v: this.s, damage, damageType, useDamageReduction: true, onDied: () => this.enterState('death', true) });
    if (res.hitFlashTimer) this.s.hitFlashTimer = res.hitFlashTimer;
    this.emitStateChanged();
    return { mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage, dodged: res.dodged };
  }
  private gainExp(amount: number): void { if (applyHeroExpGain({ bus: this.bus, heroId: this.id, x: this.s.x, y: this.s.y, v: this.s, amount, growthPercent: runtimeConfig.paladin.expGrowthPercent ?? 10 })) this.emitStateChanged(); }
  resetProgress(): void { resetHeroBase(this.s, runtimeConfig.paladin.expBase ?? 100, () => this.revive()); }
  revive(hpPercent = 100): void { this.dash = { holyJumpVx: 0, pendingJumpDist: 0, bashRem: 0, bashVx: 0 }; this.move.target = null; this.move.pursuitId = null; reviveHeroBase(this.bus, this.s, hpPercent, () => this.enterState('idle', true), () => this.emitStateChanged()); }
  triggerAction(action: PlayerActionState): void {
    if (action === 'death') { triggerHeroDeathAction(this.bus, this.s, () => this.enterState('death', true), () => this.emitStateChanged()); return; }
    if (this.s.hp <= 0) return;
    if (action === 'jump') { tryHeroJump(this.s, PALADIN_ATTACK_STATES, runtimeConfig.paladin.jumpVelocity ?? 350, () => this.enterState('jump')); return; }
    if (action === 'hurt' || action === 'idle' || action === 'move') { this.enterState(action, true); return; }
    const skillConfig = runtimeConfig.paladin.skills[action];
    if (!skillConfig || !this.isSkillEnabled(action)) return;
    const bypassCd = this.s.noCooldown && this.s.isFocusedHero;
    if ((this.s.cooldowns[action] ?? 0) > 0 && !this.s.paused && !bypassCd) return;
    this.s.cooldowns[action] = bypassCd ? 0 : getEffectiveHeroSkillCooldown('paladin', action, skillConfig.cooldown) / (1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed);
    this.s.lockedFrame = null;
    if (action === 'pala_shield_bash' || action === 'pala_holy_jump') {
      const t = selectMeleePursuitTarget(this.s.x, this.s.groundY, this.s.activeTargets, this.move.pursuitId).target;
      const prep = preparePaladinSpecialLaunch({ bus: this.bus, heroId: this.id, action, x: this.s.x, groundY: this.s.groundY, facing: this.s.facing, dashDistance: skillConfig.dashDistance, targetX: t?.x });
      this.s.facing = prep.facing; this.dash.bashRem = prep.bashDashRemaining; this.dash.bashVx = prep.bashDashVx; this.dash.pendingJumpDist = prep.pendingHolyJumpDist;
    }
    this.enterState(action, true);
  }
  private enterState(next: PlayerActionState, force = false): void { if (!force && this.s.state === next) return; this.s.state = next; this.s.frameIndex = 0; this.s.frameTimer = 0; this.s.releaseFiredForClip = false; this.emitStateChanged(); }
  private advanceAnimation(dt: number): void {
    if (this.s.lockedFrame !== null) return;
    const clip = this.getClipMeta(this.s.state);
    const speedMult = PALADIN_ATTACK_STATES.has(this.s.state) ? 1 + ((runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100) * this.s.personalPassives.speed : 1;
    const step = advanceClipFrames({
      clip, dt, state: this.s.state, frameIndex: this.s.frameIndex, frameTimer: this.s.frameTimer, releaseFiredForClip: this.s.releaseFiredForClip, speedMult,
      onRelease: () => { this.dash.bashRem = 0; executePaladinSkillRelease({ id: this.id, x: this.s.x, groundY: this.s.groundY, facing: this.s.facing, personalDamageRank: this.s.personalPassives.damage, skillLevels: this.s.skillLevels, buffs: this.s.buffs, activeTargets: this.s.activeTargets, bus: this.bus, clampX: (x) => clampMeleeX(x, getMeleeMinX('paladin')), setX: (v) => { this.s.x = v; }, applySelfShield: (a, d) => { this.applyTimedShield(a, d); } }, this.s.state); },
      onFinishNonLoop: () => this.enterState('idle', true),
    });
    if (!step.finished) {
      if (this.s.state === 'pala_holy_jump' && step.frameIndex === 1 && this.dash.pendingJumpDist > 0) {
        const air = 0.24; this.s.vy = -((runtimeConfig.paladin.gravity ?? 1100) * air) * 0.5; this.s.y -= 1;
        this.dash.holyJumpVx = (this.s.facing * Math.max(40, this.dash.pendingJumpDist)) / air; this.dash.pendingJumpDist = 0;
      }
      this.s.frameIndex = step.frameIndex; this.s.frameTimer = step.frameTimer; this.s.releaseFiredForClip = step.releaseFiredForClip; if (step.changed) this.emitStateChanged();
    }
  }
  restoreSaveState(d: SavedHeroState): void { restoreHeroActorSaveState(this.s, d, (st, f) => this.enterState(st, f), () => this.emitStateChanged()); }
  private getClipMeta(state: PlayerActionState): AnimationClipMeta { return (paladinAnimationsData.animations as Record<string, AnimationClipMeta>)[state] ?? paladinAnimationsData.animations.idle; } private emitStateChanged(): void { if (this.s.isFocusedHero) emitHeroStateChanged(this.bus, this.s, this.getClipMeta(this.s.state).frames.length, true); }
}
