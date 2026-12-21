import type { SkillAudioConfig } from './runtime_config/hero_config_types';
import type { HeroClass } from './types/hero_types';

export type CastleUpgradeId =
  | 'wall_hp'
  | 'wall_dr'
  | 'weapon_slots'
  | 'wall_repair_phase'
  | 'merc_max_hired'
  | 'merc_stats'
  | 'merc_shop_slots'
  | 'merc_min_roll';

export interface CastleUpgradeConfig {
  label: string;
  description: string;
  unitLabel: string;
  stepValue: number;
  baseCostCopper: number;
  costStepCopper: number;
  maxLevel: number;
}

export interface CastleConfig {
  upgrades: Record<CastleUpgradeId, CastleUpgradeConfig>;
  repairCostPerHp: number;
  baseWeaponSlots: number;
  armorShopSlots: number;
  weaponPriceCopper: number;
  armorPriceCopper: number;
  weaponRollMinPercent: number;
  weaponRollMaxPercent: number;
  armorRollMinPercent: number;
  armorRollMaxPercent: number;
  armorDrMinPercent: number;
  armorDrMaxPercent: number;
  victoryAudio: SkillAudioConfig;
}

export type WeaponStatKey =
  | 'baseDamage'
  | 'attackCooldown'
  | 'critChancePercent'
  | 'critDamagePercent'
  | 'magSize'
  | 'reloadTime'
  | 'moveSpeed'
  | 'meleeRange';

export type ArmorStatKey = 'maxHp' | 'dodgeChancePercent';

export interface GearStatRoll<K extends string = string> {
  key: K;
  label: string;
  baseValue: number;
  deltaPercent: number;
  finalValue: number;
  lowerIsBetter?: boolean;
  unit?: string;
}

export interface WeaponOffer {
  id: string;
  heroClass: HeroClass;
  name: string;
  priceCopper: number;
  purchased: boolean;
  stats: GearStatRoll<WeaponStatKey>[];
}

export interface ArmorOffer {
  id: string;
  heroClass: HeroClass;
  name: string;
  priceCopper: number;
  purchased: boolean;
  stats: GearStatRoll<ArmorStatKey>[];
  damageReductionPercent: number;
}

export interface EquippedHeroGear {
  weapon: WeaponOffer | null;
  armor: ArmorOffer | null;
}

export interface CastleStateSnapshot {
  upgrades: Record<CastleUpgradeId, number>;
  wallHpBonusPercent: number;
  wallDamageReductionPercent: number;
  wallAutoRepairPerPhase: number;
  weaponSlotCount: number;
  armorSlotCount: number;
  weaponOffers: WeaponOffer[];
  armorOffers: ArmorOffer[];
  equippedByHero: Partial<Record<HeroClass, EquippedHeroGear>>;
  shopMapNumber: number;
}
