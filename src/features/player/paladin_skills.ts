import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, PlayerActionState } from '../../shared/types';
import {
  computePaladinScaledDamage,
  emitPaladinTargetHit,
  executePaladinSupportOrWaveSkill,
  type PaladinSkillContext,
} from './paladin_skill_effects';

export type { PaladinSkillContext };

export function executePaladinSkillRelease(
  ctx: PaladinSkillContext,
  state: PlayerActionState
): void {
  const skillConfig = runtimeConfig.paladin.skills[state];
  if (!skillConfig) return;

  const skillLevel = ctx.skillLevels?.[state] ?? 1;
  const projType = skillConfig.projectileType;
  const projStat = runtimeConfig.projectiles[projType];
  const damageType: DamageType = skillConfig.damageType ?? runtimeConfig.paladin.damageType;
  const scaledDamage = computePaladinScaledDamage(state, ctx.personalDamageRank, ctx.buffs, skillLevel);
  const meleeRange = Math.max(24, runtimeConfig.paladin.meleeRange ?? 62);

  if (executePaladinSupportOrWaveSkill(ctx, state, skillConfig, projStat, scaledDamage, damageType)) {
    return;
  }

  if (state === 'pala_shield_bash') {
    const prevX = ctx.x;
    const dashDist = Math.max(32, skillConfig.dashDistance ?? 88);
    const nextX = ctx.clampX(ctx.x + ctx.facing * Math.round(dashDist * 0.45));
    const dashTraveled = Math.abs(nextX - prevX);
    ctx.setX(nextX);

    const lanceReach = Math.max(24, Math.round((meleeRange + 95) * ((projStat?.hitRadius ?? 66) / 66)));
    ctx.bus.emit('player:melee_attack', {
      attackerId: ctx.id,
      kind: 'pala_shield_bash',
      x: nextX,
      y: ctx.groundY - 26,
      direction: ctx.facing,
      radius: lanceReach,
    });

    const stunDuration = Math.max(0.5, scaleSkillDurationStat(skillConfig.stunDuration ?? 2.0, skillLevel) ?? 2.0);
    const knockbackX = scaleSkillIntStat(skillConfig.knockbackX ?? projStat?.knockbackX ?? 40, skillLevel);
    const backReach = 28 + dashTraveled;
    const hitList = ctx.activeTargets
      .filter((t) => {
        if (!t.alive || t.hoverHeight > 42 || Math.abs(t.y - ctx.groundY) > 56) return false;
        const forwardDx = (t.x - nextX) * ctx.facing;
        return forwardDx >= -backReach && forwardDx <= lanceReach + t.radius * 0.35;
      })
      .sort((a, b) => Math.abs(a.x - nextX) - Math.abs(b.x - nextX))
      .slice(0, 3);

    for (const target of hitList) {
      emitPaladinTargetHit(ctx, target, scaledDamage, damageType, 'pala_shield_bash', { knockbackX, stunDuration });
    }
    return;
  }

  if (state === 'pala_holy_jump') {
    const hitRadius = Math.max(24, Math.round((projStat?.hitRadius ?? 145) * (meleeRange / 62)));
    const stunDuration = Math.max(0.5, scaleSkillDurationStat(skillConfig.stunDuration ?? 1.0, skillLevel) ?? 1.0);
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
      return Math.hypot(t.x - ctx.x, (t.y - ctx.groundY) * 1.25) <= hitRadius + t.radius * 0.4;
    });
    for (const target of hitList) {
      emitPaladinTargetHit(ctx, target, scaledDamage, damageType, 'pala_holy_jump', { stunDuration });
    }
    return;
  }

  // Normal attack: small AoE splash melee damage
  const splashRadius = Math.max(18, Math.round((projStat?.hitRadius ?? 78) * (meleeRange / 62)));
  const impactX = ctx.x + ctx.facing * 24;
  ctx.bus.emit('player:melee_attack', {
    attackerId: ctx.id,
    kind: 'pala_normal',
    x: impactX,
    y: ctx.groundY - 22,
    direction: ctx.facing,
    radius: splashRadius,
  });

  const maxTargets = Math.max(1, Math.round(skillConfig.maxTargets ?? projStat?.pierce ?? 4));
  const hitList = ctx.activeTargets
    .filter((t) => {
      if (!t.alive || t.hoverHeight > 42) return false;
      const dy = Math.abs(t.y - ctx.groundY);
      return dy <= Math.max(36, Math.round(splashRadius * 0.7)) && Math.hypot(t.x - impactX, dy) <= splashRadius + t.radius * 0.3;
    })
    .sort((a, b) => Math.abs(a.x - impactX) - Math.abs(b.x - impactX))
    .slice(0, maxTargets);

  const heavyStunDuration = Math.max(0, scaleSkillDurationStat(skillConfig.stunDuration ?? 0.5, skillLevel) ?? 0);
  for (const target of hitList) {
    const stunDuration =
      target.armorType === 'heavy' && heavyStunDuration > 0 ? heavyStunDuration : undefined;
    emitPaladinTargetHit(ctx, target, scaledDamage, damageType, 'pala_normal', { stunDuration });
  }
}

export function preparePaladinSpecialLaunch(params: {
  bus: PaladinSkillContext['bus'];
  heroId: string;
  action: PlayerActionState;
  x: number;
  groundY: number;
  facing: -1 | 1;
  dashDistance?: number;
  targetX?: number;
}): { facing: -1 | 1; bashDashRemaining: number; bashDashVx: number; pendingHolyJumpDist: number } {
  const { bus, heroId, action, x, groundY, dashDistance, targetX } = params;
  const facing: -1 | 1 = targetX !== undefined ? (targetX <= x ? -1 : 1) : params.facing;
  if (action === 'pala_shield_bash') {
    const slideDur = 0.22;
    return {
      facing,
      bashDashRemaining: slideDur,
      bashDashVx: (facing * Math.max(32, dashDistance ?? 88) * 0.55) / slideDur,
      pendingHolyJumpDist: 0,
    };
  }
  const pendingHolyJumpDist = Math.min(dashDistance ?? 120, targetX !== undefined ? Math.abs(targetX - x) : 96);
  bus.emit('player:paladin_audio', { sound: 'pala_holy_jump_takeoff' });
  bus.emit('player:melee_attack', {
    attackerId: heroId, kind: 'pala_holy_jump', x, y: groundY, direction: facing, radius: 44, comboStep: 1, suppressAudio: true,
  });
  return { facing, bashDashRemaining: 0, bashDashVx: 0, pendingHolyJumpDist };
}

