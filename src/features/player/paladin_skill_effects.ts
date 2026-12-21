import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import { getEffectiveHeroBaseDamage, getEffectiveHeroCritChance, getEffectiveHeroCritDamage } from '../../shared/hero_equipment';
import { getSkillLevelMultiplier, scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig, type HeroSkillConfig, type ProjectileStatConfig } from '../../shared/runtime_config';
import type { DamageType, FacingDirection, PlayerActionState, TargetSnapshot } from '../../shared/types';
import type { HeroBuffTracker } from './shared/hero_buffs';

export const PALADIN_ATTACK_STATES = new Set<PlayerActionState>(['shoot', 'pala_earth_wave', 'pala_shield', 'pala_shield_bash', 'pala_holy_jump', 'pala_immortal']);
export const PALADIN_AUTO_SKILLS: readonly PlayerActionState[] = ['pala_earth_wave', 'pala_shield', 'pala_shield_bash', 'pala_holy_jump', 'pala_immortal'];

export interface PaladinSkillContext {
  id: string;
  x: number;
  groundY: number;
  facing: FacingDirection;
  personalDamageRank: number;
  skillLevels?: Record<string, number>;
  buffs: HeroBuffTracker;
  activeTargets: TargetSnapshot[];
  bus: EventBus;
  clampX: (x: number) => number;
  setX: (x: number) => void;
  applySelfShield: (amount: number, duration: number) => void;
}

export function computePaladinScaledDamage(
  skillState: PlayerActionState,
  personalDamageRank: number,
  buffs: HeroBuffTracker,
  skillLevel = 1
): number {
  const cfg = runtimeConfig.paladin;
  const skillConfig = cfg.skills[skillState];
  const effBase = getEffectiveHeroBaseDamage('paladin');
  if (!skillConfig) return effBase;
  const baseDamage =
    typeof skillConfig.damagePercent === 'number'
      ? (effBase * skillConfig.damagePercent) / 100
      : skillConfig.damage;
  const dmgStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
  const damageMult = 1 + dmgStep * personalDamageRank;
  const buffFields = buffs.getFields();
  const buffMult = buffFields.damageBuffRemaining > 0 ? 1 + buffFields.damageBuffPercent / 100 : 1;
  return Math.max(1, Math.round(baseDamage * damageMult * buffMult * getSkillLevelMultiplier(skillLevel)));
}

export function emitPaladinTargetHit(
  ctx: PaladinSkillContext,
  target: TargetSnapshot,
  scaledDamage: number,
  damageType: DamageType,
  projType: NonNullable<(typeof runtimeConfig.paladin.skills)[string]>['projectileType'],
  extra: { knockbackX?: number; stunDuration?: number } = {}
): void {
  if (rollDodge(target.dodgeChancePercent, damageType)) {
    ctx.bus.emit('combat:dodged', { x: target.x, y: target.y - target.hoverHeight - 52, isHero: false, targetId: target.id });
    return;
  }
  const critChancePercent = getEffectiveHeroCritChance('paladin');
  const critDamagePercent = getEffectiveHeroCritDamage('paladin');
  const isCrit = critChancePercent > 0 && Math.random() * 100 < critChancePercent;
  const rolledDamage = isCrit
    ? Math.max(1, Math.round((scaledDamage * critDamagePercent) / 100))
    : scaledDamage;
  const finalDamage = computeArmorDamage(rolledDamage, damageType, target.armorType);
  ctx.bus.emit('combat:projectile_hit', {
    targetId: target.id,
    attackerId: ctx.id,
    damage: finalDamage,
    damageType,
    damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
    projectileType: projType,
    x: target.x,
    y: target.y - target.hoverHeight - 28,
    isCrit,
    isWeakSpot: isCrit,
    knockbackX: extra.knockbackX,
    stunDuration: extra.stunDuration,
  });
}

export function executePaladinSupportOrWaveSkill(
  ctx: PaladinSkillContext,
  state: PlayerActionState,
  skillConfig: HeroSkillConfig,
  projStat: ProjectileStatConfig | undefined,
  scaledDamage: number,
  damageType: DamageType
): boolean {
  const skillLevel = ctx.skillLevels?.[state] ?? 1;
  if (state === 'pala_earth_wave') {
    const aimX = ctx.x + ctx.facing * 280;
    ctx.bus.emit('player:projectile_spawned', {
      attackerId: ctx.id,
      projectileType: 'pala_earth_wave',
      x: ctx.x + ctx.facing * 42,
      y: ctx.groundY,
      direction: ctx.facing,
      angle: ctx.facing < 0 ? Math.PI : 0,
      aimX,
      aimY: ctx.groundY,
      damage: scaledDamage,
      damageType,
      groundY: ctx.groundY,
      critChancePercent: getEffectiveHeroCritChance('paladin'),
      critDamagePercent: getEffectiveHeroCritDamage('paladin'),
      knockbackX: scaleSkillIntStat(skillConfig.knockbackX ?? projStat?.knockbackX ?? 140, skillLevel),
    });
    return true;
  }

  if (state === 'pala_shield') {
    const buffDuration = Math.max(1, scaleSkillDurationStat(skillConfig.buffDuration ?? 6.0, skillLevel) ?? 6.0);
    const drPercent = Math.max(10, Math.min(85, scaleSkillIntStat(skillConfig.buffPercent ?? 40, skillLevel, 85) ?? 40));
    ctx.applySelfShield(scaledDamage, buffDuration);
    ctx.buffs.applyDamageReduction(drPercent, buffDuration);
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_shield',
      x: ctx.x,
      y: ctx.groundY - 26,
      direction: ctx.facing,
      radius: Math.max(16, projStat?.hitRadius ?? 48),
    });
    return true;
  }

  if (state === 'pala_immortal') {
    const duration = Math.max(1, scaleSkillDurationStat(skillConfig.buffDuration ?? 4.0, skillLevel) ?? 4.0);
    ctx.buffs.applyInvulnerable(duration);
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_immortal',
      x: ctx.x,
      y: ctx.groundY,
      direction: ctx.facing,
      radius: Math.max(16, projStat?.hitRadius ?? 56),
    });
    return true;
  }

  return false;
}
