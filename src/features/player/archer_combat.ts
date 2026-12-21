import type { EventBus } from '../../shared/event_bus';
import { getEffectiveHeroBaseDamage, getEffectiveHeroCritChance, getEffectiveHeroCritDamage } from '../../shared/hero_equipment';
import { scaleSkillDurationStat, scaleSkillIntStat } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { AnimationClipMeta, FacingDirection, TargetSnapshot } from '../../shared/types';
import type { HeroActorState } from './shared/hero_actor_state';
import { computeScaledSkillDamage } from './shared/hero_clip_stepper';
import {
  computeHeroLevelPassiveBonus,
  doesHeroPassiveApplyToAction,
} from './shared/hero_level_passive';

export function spawnArcherProjectile(
  bus: EventBus,
  s: HeroActorState,
  clip: AnimationClipMeta,
  normalRange: number,
  selectTarget: () => TargetSnapshot | null
): void {
  const skillConfig = runtimeConfig.archer.skills[s.state];
  if (!skillConfig) return;

  const skillLevel = s.skillLevels[s.state] ?? 1;
  const scaledDamage = computeScaledSkillDamage(
    getEffectiveHeroBaseDamage('archer'),
    skillConfig,
    s.personalPassives.damage,
    s.buffs,
    skillLevel
  );
  const passiveCrit = doesHeroPassiveApplyToAction('archer', s.state)
    ? computeHeroLevelPassiveBonus('archer', s.level)
    : 0;
  const critChancePercent = Math.min(100, getEffectiveHeroCritChance('archer') + passiveCrit);
  const critDamagePercent = getEffectiveHeroCritDamage('archer');

  let aimX = s.manualAimX;
  let aimY = s.manualAimY;
  if (s.pendingAimMode === 'auto') {
    const target = selectTarget();
    if (target) {
      aimX = target.x;
      aimY = target.y - target.hoverHeight - target.hitboxOffsetY - target.hitboxHeight * 0.5;
    }
  }

  const shootDir: FacingDirection = aimX <= s.x ? -1 : 1;
  s.facing = shootDir;
  const offset = clip.muzzleOffset ?? { x: 48, y: -58 };
  const scale = runtimeConfig.archer.spriteScale;
  const effectiveMuzzleX = Math.min(offset.x * scale, Math.max(8, Math.abs(aimX - s.x) * 0.45));
  const spawnX = s.x + shootDir * effectiveMuzzleX;
  const spawnY = s.y + offset.y * scale;
  const safeAimX = Math.abs(aimX - spawnX) < 12 ? spawnX + shootDir * 36 : aimX;
  const angle = Math.atan2(aimY - spawnY, safeAimX - spawnX);
  const damageType = skillConfig.damageType ?? runtimeConfig.archer.damageType;

  if (s.state === 'skill_ice_rain') {
    const arrowCount = Math.max(1, skillConfig.pelletCount ?? 5);
    const zoneWidth = Math.max(96, (runtimeConfig.projectiles.ice_rain?.hitRadius ?? 104) * 1.4);
    for (let i = 0; i < arrowCount; i++) {
      const frac = arrowCount === 1 ? 0 : i / (arrowCount - 1) - 0.5;
      const staggerY = (i % 2 === 0 ? -10 : 10) + (i - (arrowCount - 1) * 0.5) * 4;
      bus.emit('player:projectile_spawned', {
        attackerId: s.id, projectileType: skillConfig.projectileType, x: spawnX, y: spawnY,
        direction: shootDir, angle, aimX: safeAimX + frac * zoneWidth, aimY: aimY + staggerY,
        damage: scaledDamage, damageType, groundY: s.groundY, critChancePercent, critDamagePercent,
      });
    }
    return;
  }

  if (s.state === 'skill_wind_volley') {
    const arrowCount = skillConfig.pelletCount ?? 5;
    const spread = skillConfig.spreadRad ?? 0.34;
    const slowPercent = scaleSkillIntStat(skillConfig.slowPercent ?? 30, skillLevel, 85);
    const slowDuration = scaleSkillDurationStat(skillConfig.slowDuration ?? 3.0, skillLevel);
    for (let i = 0; i < arrowCount; i++) {
      const offsetAngle = arrowCount === 1 ? 0 : (i / (arrowCount - 1) - 0.5) * spread;
      bus.emit('player:projectile_spawned', {
        attackerId: s.id, projectileType: skillConfig.projectileType, x: spawnX, y: spawnY,
        direction: shootDir, angle: angle + offsetAngle, aimX: safeAimX, aimY,
        damage: scaledDamage, damageType, groundY: s.groundY, critChancePercent, critDamagePercent,
        slowPercent, slowDuration,
      });
    }
    return;
  }

  bus.emit('player:projectile_spawned', {
    attackerId: s.id, projectileType: skillConfig.projectileType, x: spawnX, y: spawnY,
    direction: shootDir, angle, aimX: safeAimX, aimY,
    damage: scaledDamage, damageType, groundY: s.groundY, critChancePercent, critDamagePercent,
    maxRange: s.state === 'shoot' ? normalRange : undefined,
  });
}
