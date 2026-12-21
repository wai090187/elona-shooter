import type { MercenaryBaseStats, MercenaryKind, MercenaryRollKey } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { MercUnit } from './mercenary_payroll';

export interface MercLevelableStats {
  maxHp: number;
  damage: number;
  attackCooldown: number;
  critChancePercent: number;
  critDamagePercent: number;
}

const STAT_KEYS: readonly MercenaryRollKey[] = [
  'maxHp',
  'damage',
  'attackCooldown',
  'critChancePercent',
  'critDamagePercent',
];

function rollInt(min: number, max: number, rng: () => number): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function pickDistinctStats(count: number, rng: () => number, skipDamage = false): MercenaryRollKey[] {
  const pool = skipDamage ? STAT_KEYS.filter((k) => k !== 'damage') : [...STAT_KEYS];
  const target = Math.max(1, Math.min(pool.length, Math.round(count)));
  const picked: MercenaryRollKey[] = [];
  while (picked.length < target && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function applyMercenaryLevelStep(
  stats: MercLevelableStats,
  unitCfg: MercenaryBaseStats,
  rng: () => number = Math.random
): MercenaryRollKey[] {
  const keys = pickDistinctStats(unitCfg.levelUpStatCount, rng, unitCfg.damage <= 0);
  for (const key of keys) {
    const pct = rollInt(unitCfg.levelUpMinPercent, unitCfg.levelUpMaxPercent, rng);
    if (key === 'attackCooldown') {
      const drop = Math.max(0.01, (stats.attackCooldown * pct) / 100);
      stats.attackCooldown = Math.max(0.15, Math.round((stats.attackCooldown - drop) * 100) / 100);
    } else if (key === 'critChancePercent') {
      const inc = Math.max(1, Math.round((stats.critChancePercent * pct) / 100));
      stats.critChancePercent = Math.min(100, Math.round((stats.critChancePercent + inc) * 10) / 10);
    } else {
      const inc = Math.max(1, Math.round((stats[key] * pct) / 100));
      stats[key] = stats[key] + inc;
    }
  }
  return keys;
}

export function computeMercStatsForLevel(
  unitCfg: MercenaryBaseStats,
  level: number,
  rng: () => number = Math.random
): MercLevelableStats {
  const stats: MercLevelableStats = {
    maxHp: unitCfg.maxHp,
    damage: unitCfg.damage,
    attackCooldown: unitCfg.attackCooldown,
    critChancePercent: unitCfg.critChancePercent,
    critDamagePercent: unitCfg.critDamagePercent,
  };
  const steps = Math.max(0, Math.round(level) - 1);
  for (let i = 0; i < steps; i++) applyMercenaryLevelStep(stats, unitCfg, rng);
  return stats;
}

export function computeMercExpToNext(level: number, unitCfg: MercenaryBaseStats): number {
  const base = Math.max(10, unitCfg.expBase);
  const growth = Math.max(0, unitCfg.expGrowthPercent) / 100;
  return Math.max(1, Math.round(base * Math.pow(1 + growth, Math.max(0, level - 1))));
}

export function computeMercRebuyCost(kind: MercenaryKind, level: number): number {
  const cfg = runtimeConfig.mercenaries.units[kind];
  const scale = 1 + (Math.max(1, level) - 1) * (Math.max(0, cfg.rebuyCostPerLevelPercent) / 100);
  return Math.max(0, Math.round(cfg.hireCostCopper * scale));
}

export function grantMercExp(
  unit: MercUnit,
  amount: number,
  statBonusPercent: number,
  rng: () => number = Math.random
): boolean {
  if (amount <= 0) return false;
  const cfg = runtimeConfig.mercenaries.units[unit.kind];
  unit.exp += Math.round(amount);
  let leveled = false;
  while (unit.exp >= unit.expToNextLevel) {
    unit.exp -= unit.expToNextLevel;
    unit.level += 1;
    unit.expToNextLevel = computeMercExpToNext(unit.level, cfg);
    const nextBase: MercLevelableStats = {
      maxHp: unit.baseMaxHp,
      damage: unit.baseDamage,
      attackCooldown: unit.attackCooldown,
      critChancePercent: unit.critChancePercent,
      critDamagePercent: unit.critDamagePercent,
    };
    const changed = applyMercenaryLevelStep(nextBase, cfg, rng);
    const oldHp = unit.baseMaxHp;
    unit.baseMaxHp = nextBase.maxHp;
    unit.baseDamage = nextBase.damage;
    unit.attackCooldown = nextBase.attackCooldown;
    unit.critChancePercent = nextBase.critChancePercent;
    unit.critDamagePercent = nextBase.critDamagePercent;
    const mult = 1 + statBonusPercent / 100;
    unit.maxHp = Math.max(1, Math.round(unit.baseMaxHp * mult));
    unit.damage = cfg.damage <= 0 || unit.baseDamage <= 0 ? 0 : Math.max(1, Math.round(unit.baseDamage * mult));
    if (changed.includes('maxHp') && unit.alive) unit.hp += Math.max(0, Math.round((unit.baseMaxHp - oldHp) * mult));
    unit.hp = Math.min(unit.maxHp, unit.hp);
    leveled = true;
  }
  return leveled;
}
