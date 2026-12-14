import ghostBladeStats from '../../features/bosses/ghost_blade/stats.json';
import slimeBossStats from '../../features/bosses/slime_boss/stats.json';
import combatStats from '../../features/combat/stats.json';
import birdStats from '../../features/enemies/bird/stats.json';
import birdBigStats from '../../features/enemies/bird_big/stats.json';
import catShotStats from '../../features/enemies/cat_shot/stats.json';
import dragonBabyStats from '../../features/enemies/dragon_baby/stats.json';
import goblinStats from '../../features/enemies/goblin/stats.json';
import monkeyBombStats from '../../features/enemies/monkey_bomb/stats.json';
import monkeyStats from '../../features/enemies/monkey_thrower/stats.json';
import mousePikeStats from '../../features/enemies/mouse_pike/stats.json';
import slimeStats from '../../features/enemies/slime/stats.json';
import whiteBearStats from '../../features/enemies/white_bear/stats.json';
import levelStats from '../../features/levels/stats.json';
import gunnerStats from '../../features/player/gunner_stats.json';
import monkStats from '../../features/player/monk_stats.json';
import archerStats from '../../features/player/stats.json';
import mageStats from '../../features/player/mage_stats.json';
import paladinStats from '../../features/player/paladin_stats.json';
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
import type { RuntimeGameConfig, SkillAudioConfig } from './types';

function normalizeSkillAudio(raw: unknown): SkillAudioConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const rawVol = typeof obj.volumePercent === 'number' && Number.isFinite(obj.volumePercent)
    ? obj.volumePercent
    : 100;
  const volumePercent = Math.max(0, Math.min(200, Math.round(rawVol)));
  const out: SkillAudioConfig = { volumePercent };

  if (typeof obj.customAudioId === 'string' && obj.customAudioId.trim()) {
    out.customAudioId = obj.customAudioId.trim();
  }
  if (typeof obj.customAudioName === 'string' && obj.customAudioName.trim()) {
    out.customAudioName = obj.customAudioName.trim();
  }
  if (typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec) && obj.durationSec > 0) {
    out.durationSec = Math.round(obj.durationSec * 1000) / 1000;
  }
  if (
    typeof obj.trimStartSec === 'number' &&
    Number.isFinite(obj.trimStartSec) &&
    obj.trimStartSec >= 0
  ) {
    out.trimStartSec = Math.round(obj.trimStartSec * 1000) / 1000;
  }
  if (
    typeof obj.trimEndSec === 'number' &&
    Number.isFinite(obj.trimEndSec) &&
    obj.trimEndSec > 0
  ) {
    out.trimEndSec = Math.round(obj.trimEndSec * 1000) / 1000;
  }
  if (
    typeof out.trimStartSec === 'number' &&
    typeof out.trimEndSec === 'number' &&
    out.trimEndSec <= out.trimStartSec
  ) {
    delete out.trimStartSec;
    delete out.trimEndSec;
  }
  return out;
}

export const MONSTER_TIER_ORDER: readonly RegularEnemyKind[] = [
  'mouse_pike',
  'goblin',
  'cat_shot',
  'bird',
  'monkey_thrower',
  'slime',
  'white_bear',
  'monkey_bomb',
  'dragon_baby',
  'bird_big',
];

export const BOSS_TIER_ORDER: readonly BossKind[] = ['slime_boss', 'ghost_blade'];

export const STORAGE_KEY = 'silver_horn_runtime_settings_v3';
export const CUSTOM_DEFAULT_KEY = 'silver_horn_custom_default_settings_v1';

export function cloneDefaults(): RuntimeGameConfig {
  return JSON.parse(
    JSON.stringify({
      configRevision: 4,
      archer: archerStats,
      gunner: gunnerStats,
      swordman: swordmanStats,
      monk: monkStats,
      mage: mageStats,
      paladin: paladinStats,
      passives: {
        team: squadStats.teamPassives,
        personal: squadStats.personalPassives,
      },
      projectiles: combatStats.projectiles,
      monsters: {
        mouse_pike: mousePikeStats,
        goblin: goblinStats,
        cat_shot: catShotStats,
        bird: birdStats,
        monkey_thrower: monkeyStats,
        slime: slimeStats,
        white_bear: whiteBearStats,
        monkey_bomb: monkeyBombStats,
        dragon_baby: dragonBabyStats,
        bird_big: birdBigStats,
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
  const srcObj =
    source && typeof source === 'object' && !Array.isArray(source)
      ? (source as Record<string, unknown>)
      : null;
  const prevRevision = typeof srcObj?.configRevision === 'number' ? srcObj.configRevision : 1;
  if (srcObj) {
    mergeRecords(base as unknown as Record<string, unknown>, srcObj);
  }
  base.configRevision = 4;
  for (const heroKey of ['archer', 'gunner', 'swordman', 'monk', 'mage', 'paladin'] as const) {
    const hero = base[heroKey];
    const defHero = defaults[heroKey];
    if (heroKey === 'paladin' && prevRevision < 3 && Math.abs(hero.spriteScale - 0.62) < 0.001) {
      hero.spriteScale = defHero.spriteScale;
    }
    hero.armorType = isArmorType(hero.armorType) ? hero.armorType : defHero.armorType;
    hero.damageType = isDamageType(hero.damageType) ? hero.damageType : defHero.damageType;
    hero.critChancePercent = Math.max(0, Math.min(100, hero.critChancePercent ?? 0));
    hero.critDamagePercent = Math.max(100, hero.critDamagePercent ?? 150);
    if (typeof defHero.normalRange === 'number') {
      hero.normalRange = Math.max(80, Math.round(hero.normalRange ?? defHero.normalRange));
    }
    const srcHero =
      srcObj?.[heroKey] && typeof srcObj[heroKey] === 'object' && !Array.isArray(srcObj[heroKey])
        ? (srcObj[heroKey] as Record<string, unknown>)
        : undefined;
    const srcSkills =
      srcHero?.skills && typeof srcHero.skills === 'object' && !Array.isArray(srcHero.skills)
        ? (srcHero.skills as Record<string, unknown>)
        : undefined;
    for (const [skillKey, skill] of Object.entries(hero.skills)) {
      const defSkill = defHero.skills[skillKey];
      const srcSkillObj =
        srcSkills?.[skillKey] &&
        typeof srcSkills[skillKey] === 'object' &&
        !Array.isArray(srcSkills[skillKey])
          ? (srcSkills[skillKey] as Record<string, unknown>)
          : undefined;
      skill.enabled = skillKey === 'shoot' ? true : skill.enabled !== false;
      skill.damageType = isDamageType(skill.damageType)
        ? skill.damageType
        : defSkill?.damageType ?? hero.damageType;
      skill.damage = Math.max(1, Math.round((hero.baseDamage * skill.damagePercent) / 100));
      skill.audio = normalizeSkillAudio(srcSkillObj?.audio ?? skill.audio);
    }
  }
  for (const [projKey, proj] of Object.entries(base.projectiles)) {
    const defProj = (
      defaults.projectiles as Record<string, { damageType?: unknown; maxRange?: unknown }>
    )[projKey];
    proj.damageType = isDamageType(proj.damageType)
      ? proj.damageType
      : isDamageType(defProj?.damageType)
      ? defProj.damageType
      : 'slash';
    if (typeof defProj?.maxRange === 'number') {
      proj.maxRange = Math.max(
        40,
        Math.round(typeof proj.maxRange === 'number' ? proj.maxRange : defProj.maxRange)
      );
    }
    if (
      projKey === 'mage_lightning_strike' &&
      prevRevision < 4 &&
      typeof proj.lifetime === 'number' &&
      proj.lifetime < 1.25
    ) {
      proj.lifetime = defaults.projectiles.mage_lightning_strike.lifetime;
    }
  }
  for (const kind of MONSTER_TIER_ORDER) {
    const m = base.monsters[kind];
    const dm = defaults.monsters[kind];
    m.armorType = isArmorType(m.armorType) ? m.armorType : dm.armorType;
    m.damageType = isDamageType(m.damageType) ? m.damageType : dm.damageType;
    m.spriteScale =
      typeof m.spriteScale === 'number' && Number.isFinite(m.spriteScale)
        ? Math.max(0.03, Math.min(5, Math.round(m.spriteScale * 10000) / 10000))
        : dm.spriteScale;
    if (prevRevision < 2 && kind === 'goblin' && m.spriteScale > 0.5) {
      m.spriteScale = dm.spriteScale;
    }
    if (dm.suicideBomb) {
      m.suicideBomb = true;
      m.leapDistance = m.leapDistance ?? dm.leapDistance;
    }
  }
  for (const kind of BOSS_TIER_ORDER) {
    const b = base.bosses[kind];
    const db = defaults.bosses[kind];
    b.armorType = isArmorType(b.armorType) ? b.armorType : db.armorType;
    b.damageType = isDamageType(b.damageType) ? b.damageType : db.damageType;
    b.spriteScale =
      typeof b.spriteScale === 'number' && Number.isFinite(b.spriteScale)
        ? Math.max(0.05, Math.min(5, Math.round(b.spriteScale * 10000) / 10000))
        : db.spriteScale;
  }
  base.archer.skills.shoot.cooldown = base.archer.attackCooldown;
  base.gunner.skills.shoot.cooldown = base.gunner.attackCooldown;
  base.swordman.skills.shoot.cooldown = base.swordman.attackCooldown;
  base.mage.skills.shoot.cooldown = base.mage.attackCooldown;
  base.paladin.skills.shoot.cooldown = base.paladin.attackCooldown;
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
