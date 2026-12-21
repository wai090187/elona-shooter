import type { ArmorOffer, CastleStateSnapshot, CastleUpgradeId, WeaponOffer } from '../../shared/castle_types';
import type { EventBus } from '../../shared/event_bus';
import { clearAllEquippedGear, getAllEquippedGear, setEquippedArmor, setEquippedWeapon } from '../../shared/hero_equipment';
import { INITIAL_UNLOCKED_HEROES } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { SavedCastleState } from '../../shared/save_types';
import type { HeroClass } from '../../shared/types';
import { createInitialCastleUpgrades, exportCastleSaveData, restoreCastleSaveData } from './castle_persistence';
import { rollArmorOffer, rollWeaponOffer } from './castle_shop_generator';
import { computeAutoRepairPerPhase, computeWallDamageReductionPercent, computeWeaponShopSlotCount, getCastleUpgradeCost, getCastleUpgradeMaxLevel } from './castle_upgrades_math';

export class CastleManager {
  private readonly bus: EventBus;
  private readonly rng: () => number;
  private upgrades: Record<CastleUpgradeId, number> = createInitialCastleUpgrades();
  private weaponOffers: WeaponOffer[] = [];
  private armorOffers: ArmorOffer[] = [];
  private unlockedHeroes: HeroClass[] = [...INITIAL_UNLOCKED_HEROES];
  private totalCopper = 0;
  private shopMapNumber = 0;
  private nextOfferSeq = 1;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, rng: () => number = Math.random) {
    this.bus = bus;
    this.rng = rng;
    this.unsubscribers.push(
      bus.on('economy:currency_updated', ({ totalCopper }) => { this.totalCopper = totalCopper; }),
      bus.on('squad:updated', ({ unlockedHeroes }) => {
        if (unlockedHeroes.length > 0) this.unlockedHeroes = [...unlockedHeroes];
      }),
      bus.on('level:map_cleared', ({ mapNumber }) => { this.refreshShops(mapNumber); }),
      bus.on('castle:upgrade', ({ upgradeId }) => { this.purchaseUpgrade(upgradeId); }),
      bus.on('castle:buy_weapon', ({ offerId }) => { this.buyWeapon(offerId); }),
      bus.on('castle:buy_armor', ({ offerId }) => { this.buyArmor(offerId); }),
      bus.on('settings:updated', () => { this.emitUpdated(); })
    );
    this.emitUpdated();
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  resetAll(): void {
    this.upgrades = createInitialCastleUpgrades();
    this.weaponOffers = [];
    this.armorOffers = [];
    this.shopMapNumber = 0;
    this.nextOfferSeq = 1;
    clearAllEquippedGear();
    this.emitUpdated();
  }

  refreshShops(mapNumber: number): void {
    this.shopMapNumber = mapNumber;
    const weaponSlots = computeWeaponShopSlotCount(this.upgrades.weapon_slots);
    const armorSlots = Math.max(1, Math.round(runtimeConfig.castle.armorShopSlots ?? 2));
    this.weaponOffers = Array.from({ length: weaponSlots }, () =>
      rollWeaponOffer(`wpn_${this.nextOfferSeq++}`, this.unlockedHeroes, this.rng)
    );
    this.armorOffers = Array.from({ length: armorSlots }, () =>
      rollArmorOffer(`arm_${this.nextOfferSeq++}`, this.unlockedHeroes, this.rng)
    );
    this.emitUpdated();
  }

  purchaseUpgrade(upgradeId: CastleUpgradeId): boolean {
    const current = this.upgrades[upgradeId] ?? 0;
    const maxLevel = getCastleUpgradeMaxLevel(upgradeId);
    if (current >= maxLevel) return false;
    const cost = getCastleUpgradeCost(upgradeId, current);
    if (this.totalCopper < cost) return false;

    this.bus.emit('economy:add_copper', { amount: -cost });
    this.upgrades[upgradeId] = current + 1;

    if (upgradeId === 'weapon_slots' && this.shopMapNumber > 0) {
      const targetCount = computeWeaponShopSlotCount(this.upgrades.weapon_slots);
      while (this.weaponOffers.length < targetCount) {
        this.weaponOffers.push(
          rollWeaponOffer(`wpn_${this.nextOfferSeq++}`, this.unlockedHeroes, this.rng)
        );
      }
    }
    this.emitUpdated();
    return true;
  }

  buyWeapon(offerId: string): boolean {
    const offer = this.weaponOffers.find((o) => o.id === offerId && !o.purchased);
    if (!offer || this.totalCopper < offer.priceCopper) return false;
    this.bus.emit('economy:add_copper', { amount: -offer.priceCopper });
    offer.purchased = true;
    setEquippedWeapon(offer.heroClass, offer);
    this.emitUpdated();
    return true;
  }

  buyArmor(offerId: string): boolean {
    const offer = this.armorOffers.find((o) => o.id === offerId && !o.purchased);
    if (!offer || this.totalCopper < offer.priceCopper) return false;
    this.bus.emit('economy:add_copper', { amount: -offer.priceCopper });
    offer.purchased = true;
    setEquippedArmor(offer.heroClass, offer);
    this.emitUpdated();
    return true;
  }

  getSnapshot(): CastleStateSnapshot {
    const wallHpBonusPercent = this.upgrades.wall_hp * Math.max(0, runtimeConfig.castle.upgrades.wall_hp.stepValue);
    return {
      upgrades: { ...this.upgrades },
      wallHpBonusPercent,
      wallDamageReductionPercent: computeWallDamageReductionPercent(this.upgrades.wall_dr),
      wallAutoRepairPerPhase: computeAutoRepairPerPhase(this.upgrades.wall_repair_phase),
      weaponSlotCount: computeWeaponShopSlotCount(this.upgrades.weapon_slots),
      armorSlotCount: Math.max(1, Math.round(runtimeConfig.castle.armorShopSlots ?? 2)),
      weaponOffers: this.weaponOffers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
      armorOffers: this.armorOffers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
      equippedByHero: getAllEquippedGear(),
      shopMapNumber: this.shopMapNumber,
    };
  }

  exportSaveData(): SavedCastleState {
    return exportCastleSaveData({ upgrades: this.upgrades, weaponOffers: this.weaponOffers, armorOffers: this.armorOffers, shopMapNumber: this.shopMapNumber, nextOfferSeq: this.nextOfferSeq });
  }

  restoreSaveData(data: SavedCastleState): void {
    const next = restoreCastleSaveData(data);
    this.upgrades = next.upgrades; this.weaponOffers = next.weaponOffers; this.armorOffers = next.armorOffers;
    this.shopMapNumber = next.shopMapNumber; this.nextOfferSeq = next.nextOfferSeq;
    this.emitUpdated();
  }

  emitUpdated(): void {
    this.bus.emit('castle:updated', this.getSnapshot());
  }
}
