import type { ArmorOffer, CastleUpgradeId, EquippedHeroGear, WeaponOffer } from '../../shared/castle_types';
import { clearAllEquippedGear, getAllEquippedGear, setEquippedArmor, setEquippedWeapon } from '../../shared/hero_equipment';
import type { SavedCastleState } from '../../shared/save_types';
import type { HeroClass } from '../../shared/types';

export function createInitialCastleUpgrades(): Record<CastleUpgradeId, number> {
  return {
    wall_hp: 0, wall_dr: 0, weapon_slots: 0, wall_repair_phase: 0,
    merc_max_hired: 0, merc_stats: 0, merc_shop_slots: 0, merc_min_roll: 0,
  };
}

export function exportCastleSaveData(state: {
  upgrades: Record<CastleUpgradeId, number>;
  weaponOffers: WeaponOffer[];
  armorOffers: ArmorOffer[];
  shopMapNumber: number;
  nextOfferSeq: number;
}): SavedCastleState {
  return {
    upgrades: { ...state.upgrades },
    weaponOffers: state.weaponOffers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    armorOffers: state.armorOffers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    equippedByHero: getAllEquippedGear(),
    shopMapNumber: state.shopMapNumber,
    nextOfferSeq: state.nextOfferSeq,
  };
}

export function restoreCastleSaveData(data: SavedCastleState): {
  upgrades: Record<CastleUpgradeId, number>;
  weaponOffers: WeaponOffer[];
  armorOffers: ArmorOffer[];
  shopMapNumber: number;
  nextOfferSeq: number;
} {
  clearAllEquippedGear();
  for (const [heroClass, gear] of Object.entries(data.equippedByHero ?? {}) as Array<[HeroClass, EquippedHeroGear | undefined]>) {
    if (!gear) continue;
    setEquippedWeapon(heroClass, gear.weapon ?? null);
    setEquippedArmor(heroClass, gear.armor ?? null);
  }
  const baseUpgrades = createInitialCastleUpgrades();
  for (const key of Object.keys(baseUpgrades) as CastleUpgradeId[]) {
    baseUpgrades[key] = Math.max(0, Math.round(data.upgrades?.[key] ?? 0));
  }
  return {
    upgrades: baseUpgrades,
    weaponOffers: (data.weaponOffers ?? []).map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    armorOffers: (data.armorOffers ?? []).map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    shopMapNumber: Math.max(0, Math.round(data.shopMapNumber ?? 0)),
    nextOfferSeq: Math.max(1, Math.round(data.nextOfferSeq ?? 1)),
  };
}
