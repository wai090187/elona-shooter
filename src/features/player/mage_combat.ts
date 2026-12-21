import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { getEffectiveHeroBaseDamage, getEffectiveHeroCritChance, getEffectiveHeroCritDamage } from '../../shared/hero_equipment';
import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { AnimationClipMeta, FacingDirection, PlayerActionState, TargetSnapshot } from '../../shared/types';
import type { HeroActorState } from './shared/hero_actor_state';
import { computeScaledSkillDamage } from './shared/hero_clip_stepper';
import {
  computeHeroLevelPassiveBonus,
  doesHeroPassiveApplyToAction,
} from './shared/hero_level_passive';

export function isGroundOnlyMageSkill(action: PlayerActionState): boolean {
  return action === 'mage_frozen' || action === 'mage_flame';
}

export function clampToGroundLaneY(y: number): number {
  return Math.max(levelStats.laneTopY, Math.min(levelStats.laneBottomY, y));
}

export function stepMageCastPhase(
  s: HeroActorState,
  clip: AnimationClipMeta,
  dt: number,
  frameDuration: number,
  onRelease: () => void,
  emitState: () => void
): boolean {
  if ((s.castRemaining ?? 0) <= 0) return false;
  s.castRemaining = Math.max(0, (s.castRemaining ?? 0) - dt);
  const holdFrame = Math.max(
    0,
    Math.min((clip.releaseFrame ?? clip.frames.length - 1) - 1, clip.frames.length - 1)
  );
  if (s.state === 'mage_lightning_chain' && holdFrame >= 3) {
    const castProgress = 1 - s.castRemaining / Math.max(0.1, s.castTotal || 1);
    if (castProgress < 0.22) s.frameIndex = 0;
    else if (castProgress < 0.48) s.frameIndex = 1;
    else if (castProgress < 0.72) s.frameIndex = 2;
    else s.frameIndex = Math.floor(castProgress * 22) % 2 === 0 ? 3 : 2;
  } else {
    s.frameTimer += dt;
    while (s.frameTimer >= frameDuration) {
      s.frameTimer -= frameDuration;
      if (s.frameIndex < holdFrame) s.frameIndex++;
      else if (holdFrame > 0) s.frameIndex = Math.max(0, holdFrame - 1);
    }
  }
  if (s.castRemaining <= 0) {
    s.castTotal = 0;
    s.frameIndex = Math.min(clip.releaseFrame ?? clip.frames.length - 1, clip.frames.length - 1);
    s.frameTimer = 0;
    if (!s.releaseFiredForClip) {
      s.releaseFiredForClip = true;
      onRelease();
    }
    emitState();
  }
  return true;
}

export function fireMageSkillProjectiles(
  bus: EventBus,
  s: HeroActorState,
  clip: AnimationClipMeta,
  normalRange: number,
  selectTarget: (maxRange?: number, groundOnly?: boolean) => TargetSnapshot | null
): void {
  const action = s.state;
  const skillConfig = runtimeConfig.mage.skills[action];
  if (!skillConfig) return;

  const skillLevel = s.skillLevels[action] ?? 1;
  const passiveDmgPct = doesHeroPassiveApplyToAction('mage', action)
    ? computeHeroLevelPassiveBonus('mage', s.level)
    : 0;
  const scaledDamage = computeScaledSkillDamage(
    getEffectiveHeroBaseDamage('mage'),
    skillConfig,
    s.personalPassives.damage,
    s.buffs,
    skillLevel,
    passiveDmgPct
  );
  const critChancePercent = getEffectiveHeroCritChance('mage');
  const critDamagePercent = getEffectiveHeroCritDamage('mage');
  const groundOnly = isGroundOnlyMageSkill(action);

  let aimX = s.manualAimX;
  let aimY = s.manualAimY;
  if (s.pendingAimMode === 'auto') {
    const target = selectTarget(action === 'shoot' ? normalRange : undefined, groundOnly);
    if (target) {
      aimX = target.x;
      aimY = groundOnly ? target.y : target.y - target.hoverHeight - target.hitboxOffsetY - target.hitboxHeight * 0.5;
    }
  }
  if (groundOnly || action === 'mage_lightning_strike') {
    aimY = clampToGroundLaneY(aimY);
  }

  const shootDir: FacingDirection = aimX <= s.x ? -1 : 1;
  s.facing = shootDir;
  const offset = clip.muzzleOffset ?? { x: 64, y: -62 };
  const scale = runtimeConfig.mage.spriteScale;
  const effectiveMuzzleX =
    action === 'mage_lightning_chain'
      ? offset.x * scale
      : Math.min(offset.x * scale, Math.max(10, Math.abs(aimX - s.x) * 0.45));
  const spawnX = s.x + shootDir * effectiveMuzzleX;
  const spawnY = s.y + offset.y * scale;
  const safeAimX = Math.abs(aimX - spawnX) < 12 ? spawnX + shootDir * 36 : aimX;
  const angle = Math.atan2(aimY - spawnY, safeAimX - spawnX);
  const rawDotDps = scaleSkillIntStat(skillConfig.dotDps, skillLevel);
  const dotDps = rawDotDps && passiveDmgPct > 0 ? Math.max(1, Math.round(rawDotDps * (1 + passiveDmgPct / 100))) : rawDotDps;

  bus.emit('player:projectile_spawned', {
    attackerId: s.id, projectileType: skillConfig.projectileType, x: spawnX, y: spawnY,
    direction: shootDir, angle, aimX: safeAimX, aimY, damage: scaledDamage,
    damageType: skillConfig.damageType ?? runtimeConfig.mage.damageType,
    groundY: s.groundY, critChancePercent, critDamagePercent,
    dotDps,
    dotDuration: scaleSkillDurationStat(skillConfig.dotDuration, skillLevel),
    chainCount: skillConfig.chainCount,
    freezeDuration: scaleSkillDurationStat(skillConfig.freezeDuration, skillLevel),
    maxRange: action === 'shoot' ? normalRange : undefined,
  });
}
