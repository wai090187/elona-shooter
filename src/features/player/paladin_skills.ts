import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type {
  DamageType,
  FacingDirection,
  PlayerActionState,
  TargetSnapshot,
} from '../../shared/types';
import type { HeroBuffTracker } from './shared/hero_buffs';

export interface PaladinSkillContext {
  id: string;
  x: number;
  groundY: number;
  facing: FacingDirection;
  personalDamageRank: number;
  buffs: HeroBuffTracker;
  activeTargets: TargetSnapshot[];
  bus: EventBus;
  clampX: (x: number) => number;
  setX: (x: number) => void;
  applySelfShield: (amount: number, duration: number) => void;
}

function computeScaledDamage(
  skillState: PlayerActionState,
  personalDamageRank: number,
  buffs: HeroBuffTracker
): number {
  const cfg = runtimeConfig.paladin;
  const skillConfig = cfg.skills[skillState];
  if (!skillConfig) return cfg.baseDamage;
  const baseDamage =
    typeof skillConfig.damagePercent === 'number'
      ? (cfg.baseDamage * skillConfig.damagePercent) / 100
      : skillConfig.damage;
  const dmgStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
  const damageMult = 1 + dmgStep * personalDamageRank;
  const buffFields = buffs.getFields();
  const buffMult = buffFields.damageBuffRemaining > 0 ? 1 + buffFields.damageBuffPercent / 100 : 1;
  return Math.max(1, Math.round(baseDamage * damageMult * buffMult));
}

function emitTargetHit(
  ctx: PaladinSkillContext,
  target: TargetSnapshot,
  scaledDamage: number,
  damageType: DamageType,
  projType: NonNullable<(typeof runtimeConfig.paladin.skills)[string]>['projectileType'],
  extra: { knockbackX?: number; stunDuration?: number } = {}
): void {
  const critChancePercent = runtimeConfig.paladin.critChancePercent ?? 6;
  const critDamagePercent = runtimeConfig.paladin.critDamagePercent ?? 150;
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

export function executePaladinSkillRelease(
  ctx: PaladinSkillContext,
  state: PlayerActionState
): void {
  const skillConfig = runtimeConfig.paladin.skills[state];
  if (!skillConfig) return;

  const projType = skillConfig.projectileType;
  const projStat = runtimeConfig.projectiles[projType];
  const damageType: DamageType = skillConfig.damageType ?? runtimeConfig.paladin.damageType;
  const scaledDamage = computeScaledDamage(state, ctx.personalDamageRank, ctx.buffs);
  const meleeRange = Math.max(44, runtimeConfig.paladin.meleeRange ?? 62);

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
      critChancePercent: runtimeConfig.paladin.critChancePercent ?? 6,
      critDamagePercent: runtimeConfig.paladin.critDamagePercent ?? 150,
      knockbackX: skillConfig.knockbackX ?? projStat?.knockbackX ?? 140,
    });
    return;
  }

  if (state === 'pala_shield') {
    const buffDuration = Math.max(1, skillConfig.buffDuration ?? 6.0);
    const drPercent = Math.max(10, Math.min(85, skillConfig.buffPercent ?? 40));
    ctx.applySelfShield(scaledDamage, buffDuration);
    ctx.buffs.applyDamageReduction(drPercent, buffDuration);
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_shield',
      x: ctx.x,
      y: ctx.groundY - 26,
      direction: ctx.facing,
      radius: 48,
    });
    return;
  }

  if (state === 'pala_immortal') {
    const duration = Math.max(1, skillConfig.buffDuration ?? 4.0);
    ctx.buffs.applyInvulnerable(duration);
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_immortal',
      x: ctx.x,
      y: ctx.groundY,
      direction: ctx.facing,
      radius: 56,
    });
    return;
  }

  if (state === 'pala_shield_bash') {
    const prevX = ctx.x;
    const dashDist = Math.max(32, skillConfig.dashDistance ?? 88);
    const nextX = ctx.clampX(ctx.x + ctx.facing * Math.round(dashDist * 0.45));
    const dashTraveled = Math.abs(nextX - prevX);
    ctx.setX(nextX);

    const lanceReach = meleeRange + 95;
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_shield_bash',
      x: nextX,
      y: ctx.groundY - 26,
      direction: ctx.facing,
      radius: lanceReach,
    });

    const stunDuration = Math.max(0.5, skillConfig.stunDuration ?? 2.0);
    const knockbackX = skillConfig.knockbackX ?? projStat?.knockbackX ?? 40;
    const backReach = 28 + dashTraveled;
    const hitList = ctx.activeTargets
      .filter((t) => {
        if (!t.alive || t.hoverHeight > 42) return false;
        if (Math.abs(t.y - ctx.groundY) > 56) return false;
        const forwardDx = (t.x - nextX) * ctx.facing;
        return forwardDx >= -backReach && forwardDx <= lanceReach + t.radius * 0.35;
      })
      .sort((a, b) => Math.abs(a.x - nextX) - Math.abs(b.x - nextX))
      .slice(0, 3);

    for (const target of hitList) {
      emitTargetHit(ctx, target, scaledDamage, damageType, 'pala_shield_bash', {
        knockbackX,
        stunDuration,
      });
    }
    return;
  }

  if (state === 'pala_holy_jump') {
    const hitRadius = Math.max(100, projStat?.hitRadius ?? 145);
    const stunDuration = Math.max(0.5, skillConfig.stunDuration ?? 1.0);
    ctx.bus.emit('player:paladin_audio', { sound: 'pala_holy_jump_land' });
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_holy_jump',
      x: ctx.x,
      y: ctx.groundY,
      direction: ctx.facing,
      radius: hitRadius,
      comboStep: 2,
      suppressAudio: true,
    });
    const hitList = ctx.activeTargets.filter((t) => {
      if (!t.alive || t.hoverHeight > 48) return false;
      const dx = t.x - ctx.x;
      const dy = t.y - ctx.groundY;
      return Math.hypot(dx, dy * 1.25) <= hitRadius + t.radius * 0.4;
    });
    for (const target of hitList) {
      emitTargetHit(ctx, target, scaledDamage, damageType, 'pala_holy_jump', {
        stunDuration,
      });
    }
    return;
  }

  // Normal attack: small AoE splash melee damage
  const splashRadius = Math.max(60, projStat?.hitRadius ?? 78);
  const impactX = ctx.x + ctx.facing * 24;
  ctx.bus.emit('player:melee_attack', {
    attackerId: ctx.id,
    kind: 'pala_normal',
    x: impactX,
    y: ctx.groundY - 22,
    direction: ctx.facing,
    radius: splashRadius,
  });

  const maxTargets = projStat?.pierce ?? 4;
  const hitList = ctx.activeTargets
    .filter((t) => {
      if (!t.alive || t.hoverHeight > 42) return false;
      const dy = Math.abs(t.y - ctx.groundY);
      if (dy > 52) return false;
      return Math.hypot(t.x - impactX, dy) <= splashRadius + t.radius * 0.3;
    })
    .sort((a, b) => Math.abs(a.x - impactX) - Math.abs(b.x - impactX))
    .slice(0, maxTargets);

  const heavyStunDuration = Math.max(0, skillConfig.stunDuration ?? 0.5);
  for (const target of hitList) {
    const stunDuration =
      target.armorType === 'heavy' && heavyStunDuration > 0 ? heavyStunDuration : undefined;
    emitTargetHit(ctx, target, scaledDamage, damageType, 'pala_normal', {
      stunDuration,
    });
  }
}
