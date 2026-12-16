import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { AnimationClipMeta, DamageType } from '../../shared/types';
import type { HeroActorState } from './shared/hero_actor_state';
import { computeScaledSkillDamage } from './shared/hero_clip_stepper';
import { clampMeleeX } from './shared/melee_movement';

export function getSwordmanComboReleaseFrames(clip: AnimationClipMeta): number[] {
  const comboHits = Math.max(1, runtimeConfig.swordman.skills.sword_wave?.comboHits ?? 3);
  const maxIdx = Math.max(0, clip.frames.length - 1);
  if (comboHits === 3) return [Math.min(1, maxIdx), Math.min(3, maxIdx), Math.min(5, maxIdx)];
  const out: number[] = [];
  for (let i = 0; i < comboHits; i++) {
    out.push(Math.min(maxIdx, Math.round(((i + 1) / (comboHits + 1)) * maxIdx)));
  }
  return out;
}

export function executeSwordmanMeleeHit(
  bus: EventBus,
  s: HeroActorState,
  meleeRange: number,
  comboStep?: 1 | 2 | 3,
  isFinalComboHit = true
): void {
  const skillConfig = runtimeConfig.swordman.skills[s.state];
  if (!skillConfig) return;

  const skillLevel = s.skillLevels[s.state] ?? 1;
  const projType = skillConfig.projectileType;
  const projStat = runtimeConfig.projectiles[projType];
  const damageType: DamageType = skillConfig.damageType ?? runtimeConfig.swordman.damageType;
  const scaledDamage = computeScaledSkillDamage(
    runtimeConfig.swordman.baseDamage,
    skillConfig,
    s.personalPassives.damage,
    s.buffs,
    skillLevel
  );
  const critChancePercent = runtimeConfig.swordman.critChancePercent ?? 5;
  const critDamagePercent = runtimeConfig.swordman.critDamagePercent ?? 150;
  const hitRadius =
    s.state === 'sword_tornado'
      ? Math.max(meleeRange, projStat?.hitRadius ?? 105)
      : Math.min(60, projStat?.hitRadius ?? meleeRange);
  const isCircularAoe = s.state === 'sword_tornado' || s.state === 'sword_pillar';

  const prevX = s.x;
  let dashTraveled = 0;
  if (s.state === 'sword_lightning') {
    const nextX = clampMeleeX(s.x + s.facing * Math.max(0, skillConfig.dashDistance ?? 72));
    dashTraveled = Math.abs(nextX - prevX);
    s.x = nextX;
  }

  bus.emit('player:melee_attack', {
    attackerId: s.id,
    kind: projType,
    x: s.state === 'sword_lightning' ? prevX : isCircularAoe ? s.x : s.x + s.facing * 16,
    y: isCircularAoe ? s.groundY : s.groundY - 26,
    direction: s.facing,
    radius:
      s.state === 'sword_lightning'
        ? Math.max(meleeRange, dashTraveled + 32)
        : s.state === 'sword_tornado'
        ? hitRadius
        : meleeRange,
    comboStep,
    suppressAudio: s.state === 'sword_wave' && (comboStep ?? 1) > 1,
  });

  const rawKnockbackX = scaleSkillIntStat(skillConfig.knockbackX ?? projStat?.knockbackX, skillLevel);
  const knockbackX = s.state === 'sword_wave' && !isFinalComboHit ? 0 : rawKnockbackX;
  const dotDps = scaleSkillIntStat(skillConfig.dotDps ?? projStat?.dotDps, skillLevel);
  const dotDuration = scaleSkillDurationStat(skillConfig.dotDuration ?? projStat?.dotDuration, skillLevel);
  const maxTargets = projStat?.pierce ?? 3;
  const reachX =
    s.state === 'sword_wave'
      ? Math.max(meleeRange, 64)
      : s.state === 'sword_tornado'
      ? Math.max(meleeRange, hitRadius)
      : Math.min(60, Math.max(meleeRange, hitRadius));
  const maxRowDist =
    s.state === 'sword_tornado' ? Math.max(60, Math.round(reachX * 0.78)) : isCircularAoe ? 60 : 40;
  const backReach = s.state === 'sword_lightning' ? 20 + dashTraveled : 20;

  const hitList = s.activeTargets
    .filter((target) => {
      if (!target.alive || target.hoverHeight > 42) return false;
      const dy = Math.abs(target.y - s.groundY);
      if (dy > maxRowDist) return false;
      const dx = target.x - s.x;
      if (isCircularAoe) return Math.hypot(dx, dy) <= reachX;
      const forwardDx = dx * s.facing;
      return forwardDx >= -backReach && forwardDx <= reachX + Math.min(8, target.radius * 0.25);
    })
    .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))
    .slice(0, maxTargets);

  for (const target of hitList) {
    const isCrit = critChancePercent > 0 && Math.random() * 100 < critChancePercent;
    const rolledDamage = isCrit ? Math.max(1, Math.round((scaledDamage * critDamagePercent) / 100)) : scaledDamage;
    bus.emit('combat:projectile_hit', {
      targetId: target.id, attackerId: s.id,
      damage: computeArmorDamage(rolledDamage, damageType, target.armorType),
      damageType, damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
      projectileType: projType, x: target.x, y: target.y - target.hoverHeight - 28,
      isCrit, isWeakSpot: isCrit, knockbackX, dotDps, dotDuration,
    });
  }
}

export function flushSwordmanWaveSteps(
  bus: EventBus,
  s: HeroActorState,
  clip: AnimationClipMeta,
  meleeRange: number,
  comboStepFired: number
): number {
  const frames = getSwordmanComboReleaseFrames(clip);
  let nextStep = comboStepFired;
  while (nextStep < frames.length && s.frameIndex >= frames[nextStep]) {
    nextStep++;
    executeSwordmanMeleeHit(bus, s, meleeRange, Math.min(3, nextStep) as 1 | 2 | 3, nextStep >= frames.length);
  }
  return nextStep;
}

