import { ARMOR_TYPES, DAMAGE_TYPES, isArmorType, isDamageType } from '../damage_matrix';
import { normalizeAudioConfig, normalizeCastleConfig } from './castle_normalize';
import { normalizeMercenaryConfig } from './mercenary_normalize';
import { BOSS_TIER_ORDER, DEFAULT_MONSTER_TIERS, MONSTER_TIER_ORDER, cloneDefaults } from './defaults';
import { clampMaxMonsterTiers, computeMonsterHpForTier, getMonsterTier } from './monster_tiers';
import type { RuntimeGameConfig } from './types';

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

function normalizeHeroesSection(base: RuntimeGameConfig, defaults: RuntimeGameConfig, srcObj: Record<string, unknown> | null, prevRevision: number): void {
  for (const heroKey of ['archer', 'gunner', 'swordman', 'monk', 'mage', 'paladin'] as const) {
    const hero = base[heroKey];
    const defHero = defaults[heroKey];
    if (heroKey === 'paladin' && prevRevision < 3 && Math.abs(hero.spriteScale - 0.62) < 0.001) {
      hero.spriteScale = defHero.spriteScale;
    }
    if (heroKey === 'swordman' && prevRevision < 6 && hero.meleeRange === 60) {
      hero.meleeRange = defHero.meleeRange;
    }
    hero.armorType = isArmorType(hero.armorType) ? hero.armorType : defHero.armorType;
    hero.damageType = isDamageType(hero.damageType) ? hero.damageType : defHero.damageType;
    hero.critChancePercent = Math.max(0, Math.min(100, hero.critChancePercent ?? 0));
    hero.critDamagePercent = Math.max(100, hero.critDamagePercent ?? 150);
    hero.dodgeChancePercent = Math.max(0, Math.min(100, hero.dodgeChancePercent ?? defHero.dodgeChancePercent ?? 0)); hero.dropChancePercent = Math.max(0, Math.min(100, hero.dropChancePercent ?? defHero.dropChancePercent ?? 10));
    if (typeof defHero.normalRange === 'number') {
      hero.normalRange = Math.max(80, Math.round(hero.normalRange ?? defHero.normalRange));
    }
    if (typeof defHero.moveRangePercent === 'number') {
      hero.moveRangePercent = Math.max(20, Math.min(100, Math.round(hero.moveRangePercent ?? defHero.moveRangePercent)));
    }
    if (defHero.levelPassive) {
      const lp = (hero.levelPassive ??= { ...defHero.levelPassive });
      lp.kind = defHero.levelPassive.kind;
      lp.perLevel = typeof lp.perLevel === 'number' && Number.isFinite(lp.perLevel) ? Math.max(0, lp.perLevel) : defHero.levelPassive.perLevel;
      lp.maxLevels = typeof lp.maxLevels === 'number' && Number.isFinite(lp.maxLevels) ? Math.max(0, Math.round(lp.maxLevels)) : defHero.levelPassive.maxLevels;
      if (defHero.levelPassive.applyScope) lp.applyScope = lp.applyScope === 'all' ? 'all' : 'normal';
    }
    const srcHero = srcObj?.[heroKey] && typeof srcObj[heroKey] === 'object' && !Array.isArray(srcObj[heroKey])
      ? (srcObj[heroKey] as Record<string, unknown>) : undefined;
    const srcSkills = srcHero?.skills && typeof srcHero.skills === 'object' && !Array.isArray(srcHero.skills)
      ? (srcHero.skills as Record<string, unknown>) : undefined;
    for (const [skillKey, skill] of Object.entries(hero.skills)) {
      const defSkill = defHero.skills[skillKey];
      const srcSkillObj = srcSkills?.[skillKey] && typeof srcSkills[skillKey] === 'object' && !Array.isArray(srcSkills[skillKey])
        ? (srcSkills[skillKey] as Record<string, unknown>) : undefined;
      skill.enabled = skillKey === 'shoot' ? true : skill.enabled !== false;
      skill.damageType = isDamageType(skill.damageType) ? skill.damageType : defSkill?.damageType ?? hero.damageType;
      skill.damage = Math.max(1, Math.round((hero.baseDamage * skill.damagePercent) / 100));
      if (typeof defSkill?.maxTargets === 'number') {
        skill.maxTargets = Math.max(1, Math.round(typeof skill.maxTargets === 'number' ? skill.maxTargets : defSkill.maxTargets));
      }
      skill.audio = normalizeAudioConfig(srcSkillObj?.audio ?? skill.audio);
    }
  }
}

export function normalizeRuntimeConfig(source: unknown): RuntimeGameConfig {
  const defaults = cloneDefaults();
  const base = cloneDefaults();
  const srcObj = source && typeof source === 'object' && !Array.isArray(source) ? (source as Record<string, unknown>) : null;
  const prevRevision = typeof srcObj?.configRevision === 'number' ? srcObj.configRevision : 1;
  if (srcObj) mergeRecords(base as unknown as Record<string, unknown>, srcObj);
  base.configRevision = 6;

  normalizeHeroesSection(base, defaults, srcObj, prevRevision);

  for (const [projKey, proj] of Object.entries(base.projectiles)) {
    const defProj = (defaults.projectiles as Record<string, { damageType?: unknown; maxRange?: unknown }>)[projKey];
    proj.damageType = isDamageType(proj.damageType) ? proj.damageType : isDamageType(defProj?.damageType) ? defProj.damageType : 'slash';
    if (typeof defProj?.maxRange === 'number') {
      proj.maxRange = Math.max(40, Math.round(typeof proj.maxRange === 'number' ? proj.maxRange : defProj.maxRange));
    }
    if (projKey === 'mage_lightning_strike' && prevRevision < 4 && typeof proj.lifetime === 'number' && proj.lifetime < 1.25) {
      proj.lifetime = defaults.projectiles.mage_lightning_strike.lifetime;
    }
  }
  base.scaling.maxMonsterTiers = clampMaxMonsterTiers(base.scaling.maxMonsterTiers ?? 20);
  base.scaling.mapScalingInterval = prevRevision < 5 && base.scaling.mapScalingInterval === 10
    ? 5 : Math.max(1, Math.round(base.scaling.mapScalingInterval ?? 5));
  base.scaling.mapMonsterHpPercent = Math.max(0, base.scaling.mapMonsterHpPercent ?? 20);
  base.scaling.mapMonsterDamagePercent = Math.max(0, base.scaling.mapMonsterDamagePercent ?? 50);
  base.scaling.mapMonsterSpeedPercent = Math.max(0, base.scaling.mapMonsterSpeedPercent ?? 10);

  const srcMonsters = srcObj?.monsters && typeof srcObj.monsters === 'object' && !Array.isArray(srcObj.monsters)
    ? (srcObj.monsters as Record<string, Record<string, unknown> | undefined>) : undefined;
  for (const kind of MONSTER_TIER_ORDER) {
    const m = base.monsters[kind];
    const dm = defaults.monsters[kind];
    const sm = srcMonsters?.[kind];
    m.armorType = isArmorType(m.armorType) ? m.armorType : dm.armorType;
    m.damageType = isDamageType(m.damageType) ? m.damageType : dm.damageType; m.dodgeChancePercent = Math.max(0, Math.min(100, m.dodgeChancePercent ?? dm.dodgeChancePercent ?? 0));
    m.spriteScale = typeof m.spriteScale === 'number' && Number.isFinite(m.spriteScale)
      ? Math.max(0.03, Math.min(5, Math.round(m.spriteScale * 10000) / 10000)) : dm.spriteScale;
    if (prevRevision < 2 && kind === 'goblin' && m.spriteScale > 0.5) m.spriteScale = dm.spriteScale;
    if (dm.suicideBomb) { m.suicideBomb = true; m.leapDistance = m.leapDistance ?? dm.leapDistance; }
    m.tier = prevRevision < 5 ? DEFAULT_MONSTER_TIERS[kind] : getMonsterTier(m, kind, base.scaling.maxMonsterTiers);
    const tierHp = computeMonsterHpForTier(m.tier, base.scaling.monsterBaseHp, base.scaling.monsterTierGrowthPercent);
    m.manualMaxHp = prevRevision < 5 ? false
      : typeof sm?.manualMaxHp === 'boolean' ? sm.manualMaxHp : typeof sm?.maxHp === 'number' && sm.maxHp !== tierHp;
    m.maxHp = m.manualMaxHp ? Math.max(1, Math.round(m.maxHp)) : tierHp;
  }
  for (const kind of BOSS_TIER_ORDER) {
    const b = base.bosses[kind];
    const db = defaults.bosses[kind];
    b.armorType = isArmorType(b.armorType) ? b.armorType : db.armorType;
    b.damageType = isDamageType(b.damageType) ? b.damageType : db.damageType; b.dodgeChancePercent = Math.max(0, Math.min(100, b.dodgeChancePercent ?? db.dodgeChancePercent ?? 0));
    b.spriteScale = typeof b.spriteScale === 'number' && Number.isFinite(b.spriteScale)
      ? Math.max(0.05, Math.min(5, Math.round(b.spriteScale * 10000) / 10000)) : db.spriteScale;
  }
  for (const key of ['archer', 'gunner', 'swordman', 'mage', 'paladin'] as const) {
    base[key].skills.shoot.cooldown = base[key].attackCooldown;
  }
  base.swordman.skills.sword_lightning.dashDistance ??= defaults.swordman.skills.sword_lightning.dashDistance ?? 72;
  base.archer.skills.skill_ice_rain.pelletCount ??= defaults.archer.skills.skill_ice_rain.pelletCount ?? 5;
  base.projectiles.wind_volley.pierce = 1;
  base.progression.castleMaxHp = Math.max(1, Math.round(base.progression.castleMaxHp ?? 50));
  base.progression.heroReviveSeconds = Math.max(0.5, base.progression.heroReviveSeconds ?? 10);
  base.progression.heroReviveHpPercent = Math.max(1, Math.min(100, base.progression.heroReviveHpPercent ?? 50));
  base.progression.showUnselectedHeroInfo = typeof base.progression.showUnselectedHeroInfo === 'boolean' ? base.progression.showUnselectedHeroInfo : true;
  base.progression.autoSkillFailChancePercent = Math.max(0, Math.min(100, base.progression.autoSkillFailChancePercent ?? 50));
  base.progression.autoTestRun = typeof base.progression.autoTestRun === 'boolean' ? base.progression.autoTestRun : false;
  for (const dmg of DAMAGE_TYPES) {
    for (const armor of ARMOR_TYPES) {
      const val = base.armorMatrix[dmg][armor];
      base.armorMatrix[dmg][armor] = typeof val === 'number' && Number.isFinite(val) && val >= 0
        ? Math.round(val * 1000) / 1000 : defaults.armorMatrix[dmg][armor];
    }
  }
  normalizeCastleConfig(base.castle, srcObj?.castle);
  normalizeMercenaryConfig(base.mercenaries);
  return base;
}
