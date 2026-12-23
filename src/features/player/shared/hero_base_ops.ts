import type { EventBus } from '../../../shared/event_bus';
import { MAX_SKILL_LEVEL, createInitialHeroSkillLevels, isHeroSkillUnlocked } from '../../../shared/progression';
import { runtimeConfig, type HeroSkillConfig } from '../../../shared/runtime_config';
import type { PersonalPassiveId, PlayerActionState } from '../../../shared/types';
import type { HeroActorState } from './hero_actor_state';

export function clearCooldownMap(cooldowns: Record<string, number>): void {
  for (const key of Object.keys(cooldowns)) cooldowns[key] = 0;
}

export function isHeroSkillEnabled(
  s: HeroActorState,
  skillsCfg: Record<string, HeroSkillConfig>,
  skillKey: string
): boolean {
  if (!s.allSkillsUnlocked && !isHeroSkillUnlocked(s.heroClass, skillKey, s.level)) return false;
  const cfg = skillsCfg[skillKey];
  if (cfg && cfg.enabled === false) return false;
  return !s.disabledSkills.has(skillKey);
}

export function upgradeHeroSkillLevel(
  s: HeroActorState,
  skillKey: string,
  emitState: () => void
): boolean {
  if (!(skillKey in runtimeConfig[s.heroClass].skills)) return false;
  const current = s.skillLevels[skillKey] ?? 1;
  if (current >= MAX_SKILL_LEVEL) return false;
  s.skillLevels[skillKey] = current + 1;
  emitState();
  return true;
}

export function upgradeHeroPersonalPassive(
  s: HeroActorState,
  id: PersonalPassiveId,
  emitState?: () => void
): boolean {
  if (!s.usesAmmo && (id === 'reloading' || id === 'ammo')) return false;
  const current = s.personalPassives[id] ?? 0;
  if (current >= MAX_SKILL_LEVEL) return false;
  s.personalPassives[id] = current + 1;
  emitState?.();
  return true;
}

export function setHeroSkillEnabled(s: HeroActorState, skillKey: string, enabled: boolean, emitState: () => void): void {
  if (skillKey === 'shoot') return;
  if (enabled) s.disabledSkills.delete(skillKey);
  else s.disabledSkills.add(skillKey);
  emitState();
}

export function setHeroFocusedState(s: HeroActorState, focused: boolean, emitState: () => void): void {
  s.isFocusedHero = focused;
  if (focused) {
    if (s.noCooldown) clearCooldownMap(s.cooldowns);
    emitState();
  }
}

export function triggerHeroDeathAction(bus: EventBus, s: HeroActorState, enterDeath: () => void, emitState: () => void): void {
  s.hp = 0;
  s.castRemaining = 0;
  s.castTotal = 0;
  s.reviveTotal = Math.max(0.5, runtimeConfig.progression.heroReviveSeconds ?? 10);
  s.reviveRemaining = s.reviveTotal;
  enterDeath();
  bus.emit('player:died', { heroId: s.id });
  emitState();
}

export function reviveHeroBase(
  bus: EventBus,
  s: HeroActorState,
  hpPercent: number,
  enterIdle: () => void,
  emitState: () => void
): void {
  const pct = Math.max(1, Math.min(100, hpPercent));
  s.hp = pct >= 100 ? s.maxHp : Math.max(1, Math.round((s.maxHp * pct) / 100));
  s.shield = 0;
  s.reviveRemaining = 0;
  s.reviveTotal = 0;
  s.buffs.reset();
  s.x = s.spawnX;
  s.y = s.groundY;
  s.vy = 0;
  s.lockedFrame = null;
  enterIdle();
  bus.emit('player:revived', { heroId: s.id });
  emitState();
}

export function resetHeroBase(
  s: HeroActorState,
  expBase: number,
  reviveFn: () => void
): void {
  s.level = 1;
  s.exp = 0;
  s.expToNextLevel = expBase;
  s.shield = 0;
  s.buffs.reset();
  s.personalPassives = { damage: 0, speed: 0, reloading: 0, ammo: 0 };
  s.skillLevels = createInitialHeroSkillLevels(s.heroClass);
  s.allSkillsUnlocked = false;
  reviveFn();
}

export function stepHeroVerticalPhysics(
  s: HeroActorState,
  dt: number,
  gravity: number,
  enterIdle: () => void,
  onGround?: () => void
): boolean {
  if (s.hp <= 0 && s.reviveRemaining > 0) {
    s.reviveRemaining = Math.max(0, s.reviveRemaining - dt);
    if (s.reviveRemaining <= 0) return true;
  }
  if (s.y < s.groundY || s.vy < 0) {
    s.vy += gravity * dt;
    s.y += s.vy * dt;
    if (s.y >= s.groundY) {
      s.y = s.groundY;
      s.vy = 0;
      onGround?.();
      if (s.state === 'jump') enterIdle();
    }
  }
  return false;
}

export function tryHeroJump(
  s: HeroActorState,
  attackStates: ReadonlySet<PlayerActionState>,
  jumpVelocity: number,
  enterJump: () => void
): void {
  if (s.state === 'death' || s.hp <= 0 || s.y < s.groundY || attackStates.has(s.state)) return;
  s.vy = -jumpVelocity;
  s.y -= 1;
  enterJump();
}
