import archerMercStats from '../../features/mercenaries/archer/stats.json';
import darkMageMercStats from '../../features/mercenaries/dark_mage/stats.json';
import lancerMercStats from '../../features/mercenaries/lancer/stats.json';
import militiaMercStats from '../../features/mercenaries/militia/stats.json';
import shieldMercStats from '../../features/mercenaries/shield/stats.json';
import { isDamageType } from '../damage_matrix';
import type { MercenaryBaseStats, MercenaryConfig, MercenaryKind } from '../mercenary_types';

export const MERCENARY_ORDER: readonly MercenaryKind[] = [
  'militia',
  'lancer',
  'shield',
  'archer',
  'dark_mage',
];

export function createDefaultMercenaryConfig(): MercenaryConfig {
  return {
    baseMaxHired: 1,
    baseShopSlots: 1,
    baseRollMinPercent: -50,
    baseRollMaxPercent: 50,
    maxRevives: 0,
    reviveSeconds: 6,
    shopLevelSpread: 3,
    units: {
      militia: militiaMercStats as MercenaryBaseStats,
      lancer: lancerMercStats as MercenaryBaseStats,
      shield: shieldMercStats as MercenaryBaseStats,
      archer: archerMercStats as MercenaryBaseStats,
      dark_mage: darkMageMercStats as MercenaryBaseStats,
    },
  };
}

export function normalizeMercenaryConfig(cfg: MercenaryConfig): void {
  const defaults = createDefaultMercenaryConfig();
  cfg.baseMaxHired = Math.max(0, Math.min(5, Math.round(cfg.baseMaxHired ?? 1)));
  cfg.baseShopSlots = Math.max(1, Math.min(10, Math.round(cfg.baseShopSlots ?? 1)));
  cfg.baseRollMinPercent = Math.max(-90, Math.min(0, Math.round(cfg.baseRollMinPercent ?? -50)));
  cfg.baseRollMaxPercent = Math.max(cfg.baseRollMinPercent, Math.min(200, Math.round(cfg.baseRollMaxPercent ?? 50)));
  cfg.maxRevives = Math.max(0, Math.min(20, Math.round(cfg.maxRevives ?? 0)));
  cfg.reviveSeconds = Math.max(0.5, Math.min(60, Number.isFinite(cfg.reviveSeconds) ? cfg.reviveSeconds : 6));
  cfg.shopLevelSpread = Math.max(0, Math.min(10, Math.round(cfg.shopLevelSpread ?? 3)));

  for (const kind of MERCENARY_ORDER) {
    const u = cfg.units[kind];
    const def = defaults.units[kind];
    u.kind = kind;
    u.role = def.role;
    u.damageType = isDamageType(u.damageType) ? u.damageType : def.damageType;
    u.hireCostCopper = Math.max(0, Math.round(u.hireCostCopper ?? def.hireCostCopper));
    u.dailySalaryCopper = Math.max(0, Math.round(u.dailySalaryCopper ?? def.dailySalaryCopper));
    u.maxHp = Math.max(1, Math.round(u.maxHp ?? def.maxHp));
    u.damage = Math.max(def.damage === 0 ? 0 : 1, Math.round(u.damage ?? def.damage));
    u.attackCooldown = Math.max(0.15, Math.round((u.attackCooldown ?? def.attackCooldown) * 100) / 100);
    u.range = Math.max(40, Math.round(u.range ?? def.range));
    u.critChancePercent = Math.max(0, Math.min(100, Math.round((u.critChancePercent ?? def.critChancePercent) * 10) / 10));
    u.critDamagePercent = Math.max(100, Math.round(u.critDamagePercent ?? def.critDamagePercent));
    u.dodgeChancePercent = Math.max(0, Math.min(100, Math.round((u.dodgeChancePercent ?? def.dodgeChancePercent) * 10) / 10));
    u.spriteScale = Math.max(0.08, Math.min(2, Math.round((u.spriteScale ?? def.spriteScale) * 1000) / 1000));
    if (def.projectileCount !== undefined) u.projectileCount = Math.max(1, Math.min(10, Math.round(u.projectileCount ?? def.projectileCount)));
    if (def.pierceCount !== undefined) u.pierceCount = Math.max(1, Math.min(10, Math.round(u.pierceCount ?? def.pierceCount)));
    if (def.splashRadius !== undefined) u.splashRadius = Math.max(16, Math.round(u.splashRadius ?? def.splashRadius));
    if (def.stunDuration !== undefined) u.stunDuration = Math.max(0, Math.round((u.stunDuration ?? def.stunDuration) * 100) / 100);
    if (def.slowPercent !== undefined) u.slowPercent = Math.max(0, Math.min(90, Math.round(u.slowPercent ?? def.slowPercent)));
    if (def.slowDuration !== undefined) u.slowDuration = Math.max(0, Math.round((u.slowDuration ?? def.slowDuration) * 100) / 100);
    if (def.revivesOnNextMap) u.revivesOnNextMap = true;
    u.expBase = Math.max(10, Math.round(u.expBase ?? def.expBase));
    u.expGrowthPercent = Math.max(0, Math.min(200, Math.round(u.expGrowthPercent ?? def.expGrowthPercent)));
    u.levelUpStatCount = Math.max(1, Math.min(5, Math.round(u.levelUpStatCount ?? def.levelUpStatCount)));
    u.levelUpMinPercent = Math.max(0, Math.min(100, Math.round(u.levelUpMinPercent ?? def.levelUpMinPercent)));
    u.levelUpMaxPercent = Math.max(u.levelUpMinPercent, Math.min(200, Math.round(u.levelUpMaxPercent ?? def.levelUpMaxPercent)));
    u.rebuyCostPerLevelPercent = Math.max(0, Math.min(500, Math.round(u.rebuyCostPerLevelPercent ?? def.rebuyCostPerLevelPercent)));
  }
}
