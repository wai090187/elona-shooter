import type { CastleUpgradeId } from '../../shared/castle_types';
import { runtimeConfig } from '../../shared/runtime_config';

export function getCastleUpgradeCost(id: CastleUpgradeId, currentLevel: number): number {
  const cfg = runtimeConfig.castle.upgrades[id];
  return Math.max(0, Math.round(cfg.baseCostCopper + Math.max(0, currentLevel) * cfg.costStepCopper));
}

export function getCastleUpgradeMaxLevel(id: CastleUpgradeId): number {
  return Math.max(1, Math.round(runtimeConfig.castle.upgrades[id].maxLevel ?? 10));
}

export function computeEffectiveCastleMaxHp(baseMaxHp: number, wallHpRank: number): number {
  const step = Math.max(0, runtimeConfig.castle.upgrades.wall_hp.stepValue);
  const bonusPct = Math.max(0, wallHpRank) * step;
  return Math.max(1, Math.round(Math.max(1, baseMaxHp) * (1 + bonusPct / 100)));
}

export function computeWallDamageReductionPercent(wallDrRank: number): number {
  const step = Math.max(0, runtimeConfig.castle.upgrades.wall_dr.stepValue);
  return Math.min(95, Math.max(0, wallDrRank * step));
}

export function applyWallDamageReduction(rawDamage: number, drPercent: number): number {
  if (rawDamage <= 0) return 0;
  const clampedDr = Math.min(95, Math.max(0, drPercent));
  if (clampedDr <= 0) return Math.max(1, Math.round(rawDamage));
  return Math.max(1, Math.round(rawDamage * (1 - clampedDr / 100)));
}

export function computeWallRepairCost(castleHp: number, castleMaxHp: number): number {
  const missing = Math.max(0, Math.round(castleMaxHp - castleHp));
  if (missing <= 0) return 0;
  return Math.max(0, Math.ceil(missing * Math.max(0, runtimeConfig.castle.repairCostPerHp)));
}

export function computeAutoRepairPerPhase(rank: number): number {
  const step = Math.max(0, runtimeConfig.castle.upgrades.wall_repair_phase.stepValue);
  return Math.max(0, Math.round(Math.max(0, rank) * step));
}

export function computeWeaponShopSlotCount(weaponSlotRank: number): number {
  const base = Math.max(1, Math.round(runtimeConfig.castle.baseWeaponSlots ?? 2));
  const step = Math.max(0, Math.round(runtimeConfig.castle.upgrades.weapon_slots.stepValue ?? 1));
  return Math.max(1, base + Math.max(0, weaponSlotRank) * step);
}

export function computeMercMaxHired(rank: number): number {
  const base = Math.max(0, Math.round(runtimeConfig.mercenaries.baseMaxHired ?? 1));
  const step = Math.max(0, Math.round(runtimeConfig.castle.upgrades.merc_max_hired.stepValue ?? 1));
  return Math.min(5, base + Math.max(0, rank) * step);
}

export function computeMercStatBonusPercent(rank: number): number {
  const step = Math.max(0, runtimeConfig.castle.upgrades.merc_stats.stepValue ?? 5);
  return Math.max(0, Math.max(0, rank) * step);
}

export function computeMercShopSlotCount(rank: number): number {
  const base = Math.max(1, Math.round(runtimeConfig.mercenaries.baseShopSlots ?? 1));
  const step = Math.max(0, Math.round(runtimeConfig.castle.upgrades.merc_shop_slots.stepValue ?? 1));
  return Math.max(1, base + Math.max(0, rank) * step);
}

export function computeMercRollBounds(minRollRank: number): { minPercent: number; maxPercent: number } {
  const baseMin = Math.round(runtimeConfig.mercenaries.baseRollMinPercent ?? -50);
  const maxPercent = Math.round(runtimeConfig.mercenaries.baseRollMaxPercent ?? 50);
  const step = Math.max(0, runtimeConfig.castle.upgrades.merc_min_roll.stepValue ?? 2);
  const minPercent = Math.min(maxPercent, Math.round(baseMin + Math.max(0, minRollRank) * step));
  return { minPercent, maxPercent };
}
