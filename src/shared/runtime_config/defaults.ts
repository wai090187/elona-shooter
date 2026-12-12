import ghostBladeStats from '../../features/bosses/ghost_blade/stats.json';
import slimeBossStats from '../../features/bosses/slime_boss/stats.json';
import combatStats from '../../features/combat/stats.json';
import birdStats from '../../features/enemies/bird/stats.json';
import goblinStats from '../../features/enemies/goblin/stats.json';
import monkeyStats from '../../features/enemies/monkey_thrower/stats.json';
import mousePikeStats from '../../features/enemies/mouse_pike/stats.json';
import slimeStats from '../../features/enemies/slime/stats.json';
import whiteBearStats from '../../features/enemies/white_bear/stats.json';
import levelStats from '../../features/levels/stats.json';
import gunnerStats from '../../features/player/gunner_stats.json';
import monkStats from '../../features/player/monk_stats.json';
import archerStats from '../../features/player/stats.json';
import swordmanStats from '../../features/player/swordman_stats.json';
import squadStats from '../../features/squad/stats.json';
import {
  ARMOR_TYPES,
  DAMAGE_TYPES,
  cloneArmorDamageMatrix,
  isArmorType,
  isDamageType,
} from '../damage_matrix';
import type { BossKind, RegularEnemyKind } from '../types';
import type { RuntimeGameConfig } from './types';

export const MONSTER_TIER_ORDER: readonly RegularEnemyKind[] = [
  'mouse_pike',
  'goblin',
  'bird',
  'monkey_thrower',
  'slime',
  'white_bear',
];

export const BOSS_TIER_ORDER: readonly BossKind[] = ['slime_boss', 'ghost_blade'];

export const STORAGE_KEY = 'silver_horn_runtime_settings_v3';
export const CUSTOM_DEFAULT_KEY = 'silver_horn_custom_default_settings_v1';

export function cloneDefaults(): RuntimeGameConfig {
  return JSON.parse(
    JSON.stringify({
      archer: archerStats,
      gunner: gunnerStats,
      swordman: swordmanStats,
      monk: monkStats,
      passives: {
        team: squadStats.teamPassives,
        personal: squadStats.personalPassives,
      },
      projectiles: combatStats.projectiles,
      monsters: {
        mouse_pike: mousePikeStats,
        goblin: goblinStats,
        bird: birdStats,
        monkey_thrower: monkeyStats,
        slime: slimeStats,
        white_bear: whiteBearStats,
      },
      bosses: {
        slime_boss: slimeBossStats,
        ghost_blade: ghostBladeStats,
      },
      progression: levelStats.progression,
      scaling: {
        monsterBaseHp: mousePikeStats.maxHp,
        monsterTierGrowthPercent: 20,
        bossBaseHp: slimeBossStats.maxHp,
        bossTierGrowthPercent: 50,
        bossTierFlatBonus: 30,
      },
      armorMatrix: cloneArmorDamageMatrix(),
    })
  ) as RuntimeGameConfig;
}

export function mergeRecords<T extends Record<string, unknown>>(target: T, source: unknown): T {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return target;
  const src = source as Record<string, unknown>;
  for (const key of Object.keys(target)) {
    const val = src[key];
    if (val === undefined) continue;
    const cur = target[key];
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
      mergeRecords(cur as Record<string, unknown>, val);
    } else if (typeof val === typeof cur) {
      (target as Record<string, unknown>)[key] = val;
    }
  }
  return target;
}

export function normalizeRuntimeConfig(source: unknown): RuntimeGameConfig {
  const defaults = cloneDefaults();
  const base = cloneDefaults();
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    mergeRecords(base as unknown as Record<string, unknown>, source);
  }
  for (const heroKey of ['archer', 'gunner', 'swordman', 'monk'] as const) {
    const hero = base[heroKey];
    const defHero = defaults[heroKey];
    hero.armorType = isArmorType(hero.armorType) ? hero.armorType : defHero.armorType;
    hero.damageType = isDamageType(hero.damageType) ? hero.damageType : defHero.damageType;
    hero.critChancePercent = Math.max(0, Math.min(100, hero.critChancePercent ?? 0));
    hero.critDamagePercent = Math.max(100, hero.critDamagePercent ?? 150);
    for (const [skillKey, skill] of Object.entries(hero.skills)) {
      const defSkill = defHero.skills[skillKey];
      skill.damageType = isDamageType(skill.damageType)
        ? skill.damageType
        : defSkill?.damageType ?? hero.damageType;
      skill.damage = Math.max(1, Math.round((hero.baseDamage * skill.damagePercent) / 100));
    }
  }
  for (const [projKey, proj] of Object.entries(base.projectiles)) {
    const defProj = (defaults.projectiles as Record<string, { damageType?: unknown }>)[projKey];
    proj.damageType = isDamageType(proj.damageType)
      ? proj.damageType
      : isDamageType(defProj?.damageType)
      ? defProj.damageType
      : 'slash';
  }
  for (const kind of MONSTER_TIER_ORDER) {
    const m = base.monsters[kind];
    const dm = defaults.monsters[kind];
    m.armorType = isArmorType(m.armorType) ? m.armorType : dm.armorType;
    m.damageType = isDamageType(m.damageType) ? m.damageType : dm.damageType;
  }
  for (const kind of BOSS_TIER_ORDER) {
    const b = base.bosses[kind];
    const db = defaults.bosses[kind];
    b.armorType = isArmorType(b.armorType) ? b.armorType : db.armorType;
    b.damageType = isDamageType(b.damageType) ? b.damageType : db.damageType;
  }
  base.archer.skills.shoot.cooldown = base.archer.attackCooldown;
  base.gunner.skills.shoot.cooldown = base.gunner.attackCooldown;
  base.swordman.skills.shoot.cooldown = base.swordman.attackCooldown;
  if (typeof base.swordman.skills.sword_lightning?.dashDistance !== 'number') {
    base.swordman.skills.sword_lightning.dashDistance =
      defaults.swordman.skills.sword_lightning.dashDistance ?? 72;
  }
  if (typeof base.archer.skills.skill_ice_rain?.pelletCount !== 'number') {
    base.archer.skills.skill_ice_rain.pelletCount =
      defaults.archer.skills.skill_ice_rain.pelletCount ?? 5;
  }
  base.projectiles.wind_volley.pierce = 1;
  base.progression.castleMaxHp = Math.max(1, Math.round(base.progression.castleMaxHp ?? 50));
  base.progression.heroReviveSeconds = Math.max(
    0.5,
    base.progression.heroReviveSeconds ?? 10
  );
  base.progression.heroReviveHpPercent = Math.max(
    1,
    Math.min(100, base.progression.heroReviveHpPercent ?? 50)
  );
  base.progression.showUnselectedHeroInfo =
    typeof base.progression.showUnselectedHeroInfo === 'boolean'
      ? base.progression.showUnselectedHeroInfo
      : true;
  for (const dmg of DAMAGE_TYPES) {
    for (const armor of ARMOR_TYPES) {
      const val = base.armorMatrix[dmg][armor];
      const defVal = defaults.armorMatrix[dmg][armor];
      base.armorMatrix[dmg][armor] =
        typeof val === 'number' && Number.isFinite(val) && val >= 0
          ? Math.round(val * 1000) / 1000
          : defVal;
    }
  }
  return base;
}
