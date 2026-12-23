import type { CastleUpgradeId } from '../shared/castle_types';
import type { PendingSkillOffer } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass } from '../shared/types';
import {
  chooseBestSkillOfferOption,
  computeMercOfferScore,
  computeWeaponStatScore,
  isStrictlyBetterWeaponOffer,
} from './auto_test_scoring';
import type { GameEngineInstance } from './engine_types';

export {
  chooseBestSkillOfferOption,
  computeMercOfferScore,
  computeWeaponStatScore,
  isStrictlyBetterWeaponOffer,
} from './auto_test_scoring';

const UPGRADE_PRIORITY: readonly CastleUpgradeId[] = [
  'wall_hp',
  'wall_dr',
  'wall_repair_phase',
  'weapon_slots',
  'merc_max_hired',
  'merc_stats',
  'merc_shop_slots',
  'merc_min_roll',
];

export function runAutoSkillOffersForHero(
  bus: GameEngineInstance['bus'],
  pendingOffers: readonly PendingSkillOffer[],
  activeHeroId: string,
  initialCopper: number
): number {
  if (!runtimeConfig.progression.autoTestRun) return 0;
  let copper = initialCopper;
  let bought = 0;
  for (const offer of pendingOffers) {
    if (offer.heroId !== activeHeroId) continue;
    const pick = chooseBestSkillOfferOption(offer, copper);
    if (!pick) continue;
    copper -= pick.costCopper;
    bought++;
    bus.emit('squad:buy_level_skill_offer', { offerId: offer.offerId, optionId: pick.id });
  }
  return bought;
}

export interface AutoMaintenanceResult {
  repaired: boolean;
  weaponsBought: number;
  mercsHired: number;
  upgradesBought: number;
}

export function runAutoCastleMaintenance(
  engine: Pick<GameEngineInstance, 'bus' | 'castle' | 'mercenaries' | 'squad'>,
  activeHeroClass: HeroClass | null,
  initialCopper: number
): AutoMaintenanceResult {
  const result: AutoMaintenanceResult = { repaired: false, weaponsBought: 0, mercsHired: 0, upgradesBought: 0 };
  if (!runtimeConfig.progression.autoTestRun) return result;

  let copper = initialCopper;
  const unsub = engine.bus.on('economy:currency_updated', (p) => { copper = p.totalCopper; });
  try {
    engine.bus.emit('castle:repair_wall', {});
    result.repaired = copper < initialCopper;

    const castleSnap = engine.castle.getSnapshot();
    const candidates = castleSnap.weaponOffers
      .filter((o) => isStrictlyBetterWeaponOffer(o, castleSnap.equippedByHero[o.heroClass]?.weapon))
      .sort((a, b) => {
        const aFav = activeHeroClass && a.heroClass === activeHeroClass ? 1 : 0;
        const bFav = activeHeroClass && b.heroClass === activeHeroClass ? 1 : 0;
        if (bFav !== aFav) return bFav - aFav;
        return computeWeaponStatScore(b) - computeWeaponStatScore(a);
      });
    for (const offer of candidates) {
      const latestEquipped = engine.castle.getSnapshot().equippedByHero[offer.heroClass]?.weapon;
      if (!isStrictlyBetterWeaponOffer(offer, latestEquipped) || copper < offer.priceCopper) continue;
      const before = copper;
      engine.bus.emit('castle:buy_weapon', { offerId: offer.id });
      if (copper < before) result.weaponsBought++;
    }

    for (let i = 0; i < 8; i++) {
      const mercSnap = engine.mercenaries.getSnapshot();
      if (mercSnap.hired.length >= mercSnap.maxHired) break;
      const bestOffer = mercSnap.offers
        .filter((o) => !o.purchased && o.hireCostCopper <= copper)
        .sort((a, b) => computeMercOfferScore(b) - computeMercOfferScore(a))[0];
      if (!bestOffer) break;
      const before = copper;
      engine.bus.emit('mercenary:hire', { offerId: bestOffer.id });
      if (copper < before) result.mercsHired++;
      else break;
    }

    for (let i = 0; i < 32; i++) {
      const snap = engine.castle.getSnapshot();
      const next = UPGRADE_PRIORITY
        .map((id) => {
          const level = snap.upgrades[id] ?? 0;
          const cfg = runtimeConfig.castle.upgrades[id];
          const maxLevel = Math.max(1, Math.round(cfg.maxLevel ?? 10));
          const cost = Math.max(0, Math.round(cfg.baseCostCopper + level * cfg.costStepCopper));
          return { id, level, maxLevel, cost };
        })
        .filter((u) => u.level < u.maxLevel && u.cost <= copper)
        .sort((a, b) => a.cost - b.cost)[0];
      if (!next) break;
      const before = copper;
      engine.bus.emit('castle:upgrade', { upgradeId: next.id });
      if (copper < before) result.upgradesBought++;
      else break;
    }
  } finally {
    unsub();
  }
  return result;
}
