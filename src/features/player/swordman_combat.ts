import { computeArmorDamage, getArmorDamageMultiplier } from '../../shared/damage_matrix';
import { rollDodge } from '../../shared/dodge';
import type { EventBus } from '../../shared/event_bus';
import { getEffectiveHeroBaseDamage, getEffectiveHeroCritChance, getEffectiveHeroCritDamage } from '../../shared/hero_equipment';
import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { AnimationClipMeta, DamageType } from '../../shared/types';
import type { HeroActorState } from './shared/hero_actor_state';
import { computeScaledSkillDamage } from './shared/hero_clip_stepper';
import { applyHeroLifestealFromDamage } from './shared/hero_level_passive';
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
    getEffectiveHeroBaseDamage('swordman'),
    skillConfig,
    s.personalPassives.damage,
    s.buffs,
    skillLevel
  );
  const critChancePercent = getEffectiveHeroCritChance('swordman');
  const critDamagePercent = getEffectiveHeroCritDamage('swordman');
  const meleeFactor = Math.max(0.25, meleeRange / 58);
  const baseProjRadius = projStat?.hitRadius ?? 60;
  const reachX =
    s.state === 'sword_wave'
      ? Math.max(16, Math.round(64 * (baseProjRadius / 30) * meleeFactor))
      : Math.max(16, Math.round(baseProjRadius * meleeFactor));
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
    radius: s.state === 'sword_lightning' ? Math.max(24, dashTraveled + Math.round(reachX * 0.55)) : reachX,
    comboStep,
    suppressAudio: s.state === 'sword_wave' && (comboStep ?? 1) > 1,
  });

  const rawKnockbackX = scaleSkillIntStat(skillConfig.knockbackX ?? projStat?.knockbackX, skillLevel);
  const knockbackX = s.state === 'sword_wave' && !isFinalComboHit ? 0 : rawKnockbackX;
  const dotDps = scaleSkillIntStat(skillConfig.dotDps ?? projStat?.dotDps, skillLevel);
  const dotDuration = scaleSkillDurationStat(skillConfig.dotDuration ?? projStat?.dotDuration, skillLevel);
  const maxTargets = Math.max(1, Math.round(skillConfig.maxTargets ?? projStat?.pierce ?? 3));
  const maxRowDist = isCircularAoe
    ? Math.max(48, Math.round(reachX * 0.85))
    : Math.max(48, Math.round(48 * meleeFactor));
  const backReach = s.state === 'sword_lightning' ? 20 + dashTraveled : 20;

  const hitList = s.activeTargets
    .filter((target) => {
      if (!target.alive || target.hoverHeight > 42) return false;
      const dy = Math.abs(target.y - s.groundY);
      if (dy > maxRowDist) return false;
      const dx = target.x - s.x;
      const radiusPad = Math.max(0, target.radius) * 0.3;
      if (isCircularAoe) return Math.hypot(dx, dy) <= reachX + radiusPad;
      const forwardDx = dx * s.facing;
      return forwardDx >= -backReach && forwardDx <= reachX + radiusPad;
    })
    .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))
    .slice(0, maxTargets);

  let totalDealtDamage = 0;
  for (const target of hitList) {
    if (rollDodge(target.dodgeChancePercent, damageType)) {
      bus.emit('combat:dodged', { x: target.x, y: target.y - target.hoverHeight - 52, isHero: false, targetId: target.id });
      continue;
    }
    const isCrit = critChancePercent > 0 && Math.random() * 100 < critChancePercent;
    const rolledDamage = isCrit ? Math.max(1, Math.round((scaledDamage * critDamagePercent) / 100)) : scaledDamage;
    const dealtDamage = computeArmorDamage(rolledDamage, damageType, target.armorType);
    totalDealtDamage += dealtDamage;
    bus.emit('combat:projectile_hit', {
      targetId: target.id, attackerId: s.id,
      damage: dealtDamage,
      damageType, damageMultiplier: getArmorDamageMultiplier(damageType, target.armorType),
      projectileType: projType, x: target.x, y: target.y - target.hoverHeight - 28,
      isCrit, isWeakSpot: isCrit, knockbackX, dotDps, dotDuration,
    });
  }
  applyHeroLifestealFromDamage(bus, s, s.state, totalDealtDamage);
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

