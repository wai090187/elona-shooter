import type { EventBus } from '../../shared/event_bus';
import { getEffectiveHeroBaseDamage, getEffectiveHeroCritChance, getEffectiveHeroCritDamage } from '../../shared/hero_equipment';
import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig, type HeroSkillConfig } from '../../shared/runtime_config';
import type { AnimationClipMeta, FacingDirection, PlayerActionState, TargetSnapshot } from '../../shared/types';
import type { HeroActorState } from './shared/hero_actor_state';
import { computeScaledSkillDamage } from './shared/hero_clip_stepper';
import { computeHeroLevelPassiveBonus, doesHeroPassiveApplyToAction } from './shared/hero_level_passive';

export function getGunnerEffectiveNormalRange(level: number, stageWidth: number): number {
  const base = Math.max(80, runtimeConfig.gunner.normalRange ?? Math.round(stageWidth * (2 / 3)));
  const bonus = doesHeroPassiveApplyToAction('gunner', 'shoot') ? computeHeroLevelPassiveBonus('gunner', level) : 0;
  return base + Math.round(bonus);
}

export function clampGunnerNormalRange(
  x: number, y: number, aimX: number, aimY: number, spawnY: number, maxRange: number
): { x: number; y: number } {
  const originY = y - 30;
  const dx = aimX - x;
  const dy = aimY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxRange || dist <= 0.001) return { x: aimX, y: aimY };
  const ratio = maxRange / dist;
  return { x: x + dx * ratio, y: spawnY ? originY + dy * ratio : aimY };
}

export function applyGunnerRecoil(s: HeroActorState): void {
  s.muzzleFlashTimer = 0.08;
  if (s.state === 'gun_pierce_recoil') s.recoilOffsetX = 16;
  else if (s.state === 'gun_shotgun') s.recoilOffsetX = 11;
  else if (s.state === 'gun_bazooka') s.recoilOffsetX = 13;
  else if (s.state === 'gun_gravity_cannon') s.recoilOffsetX = 15;
  else if (s.state === 'shoot') s.recoilOffsetX = 3;
}

export function fireGunnerSkillProjectiles(params: {
  bus: EventBus; s: HeroActorState; action: PlayerActionState; skillConfig: HeroSkillConfig;
  clip: AnimationClipMeta; normalRange: number; selectTarget: (maxRange?: number) => TargetSnapshot | null;
}): void {
  const { bus, s, action, skillConfig, clip, normalRange, selectTarget } = params;
  const skillLevel = s.skillLevels[action] ?? 1;
  const scaledDamage = computeScaledSkillDamage(
    getEffectiveHeroBaseDamage('gunner'), skillConfig, s.personalPassives.damage, s.buffs, skillLevel
  );
  const critChancePercent = getEffectiveHeroCritChance('gunner');
  const critDamagePercent = getEffectiveHeroCritDamage('gunner');
  const offset = clip.muzzleOffset ?? { x: 64, y: -56 };
  const spawnY = s.y + offset.y * runtimeConfig.gunner.spriteScale;

  const useAutoLinearBullet = action === 'shoot' && (s.autoFire || !s.isFocusedHero || s.pendingAimMode === 'auto');
  let aimX = s.manualAimX;
  let aimY = s.manualAimY;
  const shouldAutoPick = s.pendingAimMode === 'auto' || (action === 'shoot' && (s.autoFire || !s.isFocusedHero));
  if (shouldAutoPick) {
    const target = selectTarget(action === 'shoot' ? normalRange : undefined);
    if (target) { aimX = target.x; aimY = target.y - target.hoverHeight - target.hitboxOffsetY - target.hitboxHeight * 0.5; }
  }
  if (action === 'shoot' && !useAutoLinearBullet) {
    const clamped = clampGunnerNormalRange(s.x, s.y, aimX, aimY, spawnY, normalRange);
    aimX = clamped.x; aimY = clamped.y;
  }

  const shootDir: FacingDirection = aimX <= s.x ? -1 : 1;
  s.facing = shootDir;
  const effectiveMuzzleX = Math.min(offset.x * runtimeConfig.gunner.spriteScale, Math.max(8, Math.abs(aimX - s.x) * 0.45));
  const spawnX = s.x + shootDir * effectiveMuzzleX;
  const safeAimX = Math.abs(aimX - spawnX) < (action === 'shoot' ? 6 : 12) ? spawnX + shootDir * (action === 'shoot' ? 12 : 36) : aimX;
  const baseAngle = Math.atan2(aimY - spawnY, safeAimX - spawnX);
  const damageType = skillConfig.damageType ?? runtimeConfig.gunner.damageType;
  const baseSkillRange = runtimeConfig.projectiles[skillConfig.projectileType]?.maxRange;
  const bonusRange = action !== 'shoot' && doesHeroPassiveApplyToAction('gunner', action) ? Math.round(computeHeroLevelPassiveBonus('gunner', s.level)) : 0;
  const resolvedMaxRange = action === 'shoot' ? normalRange : bonusRange > 0 && typeof baseSkillRange === 'number' ? baseSkillRange + bonusRange : undefined;

  if (action === 'gun_shotgun') {
    const pellets = skillConfig.pelletCount ?? 7;
    const spread = skillConfig.spreadRad ?? 0.48;
    const knockbackX = scaleSkillIntStat(skillConfig.knockbackX ?? 68, skillLevel);
    for (let i = 0; i < pellets; i++) {
      bus.emit('player:projectile_spawned', {
        attackerId: s.id, projectileType: 'shotgun_pellet', x: spawnX, y: spawnY, direction: shootDir,
        angle: baseAngle + (pellets === 1 ? 0 : (i / (pellets - 1) - 0.5) * spread), aimX: safeAimX, aimY,
        damage: scaledDamage, damageType, groundY: s.groundY, critChancePercent, critDamagePercent, knockbackX, maxRange: resolvedMaxRange,
      });
    }
    return;
  }

  if (action === 'gun_flamethrower') {
    const dotDps = scaleSkillIntStat(skillConfig.dotDps ?? 8, skillLevel);
    const dotDuration = scaleSkillDurationStat(skillConfig.dotDuration ?? 3.0, skillLevel);
    for (let i = 0; i < 5; i++) {
      bus.emit('player:projectile_spawned', {
        attackerId: s.id, projectileType: 'flamethrower_flame', x: spawnX + shootDir * i * 8, y: spawnY, direction: shootDir,
        angle: baseAngle + (i - 2) * 0.09, aimX: safeAimX, aimY, damage: scaledDamage, damageType, groundY: s.groundY,
        critChancePercent, critDamagePercent, dotDps, dotDuration, maxRange: resolvedMaxRange,
      });
    }
    return;
  }

  if (action === 'gun_grenade_trio') {
    const count = skillConfig.grenadeCount ?? 3;
    const offsets = [-62, 0, 62];
    for (let i = 0; i < count; i++) {
      bus.emit('player:projectile_spawned', {
        attackerId: s.id, projectileType: 'grenade', x: spawnX, y: spawnY - 8, direction: shootDir, angle: baseAngle,
        aimX: Math.max(40, Math.min(1080, safeAimX + (offsets[i] ?? 0))), aimY: Math.max(296, Math.min(502, aimY + (i - 1) * 14)),
        damage: scaledDamage, damageType, groundY: s.groundY, critChancePercent, critDamagePercent,
        fuseSeconds: skillConfig.fuseSeconds ?? 1.0, maxRange: resolvedMaxRange,
      });
    }
    return;
  }

  bus.emit('player:projectile_spawned', {
    attackerId: s.id, projectileType: skillConfig.projectileType, x: spawnX, y: spawnY, direction: shootDir,
    angle: baseAngle, aimX: safeAimX, aimY, damage: scaledDamage, damageType, groundY: s.groundY,
    critChancePercent, critDamagePercent, useLinearBullet: useAutoLinearBullet, maxRange: resolvedMaxRange,
  });
}
