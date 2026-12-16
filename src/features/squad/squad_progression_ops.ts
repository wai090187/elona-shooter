import type { EventBus } from '../../shared/event_bus';
import {
  MAX_SKILL_LEVEL,
  getMaxHeroSkillUnlockLevel,
  getUnlockDefForMap,
  rollRandomSkillOffers,
  type PendingSkillOffer,
} from '../../shared/progression';
import type { HeroClass, HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { getTeamExpMultiplier, syncHeroExpMultipliers } from './squad_passives';
import { findSquadHeroById } from './squad_slot_layout';
import { GROUND_SLOT_IDS, isHeroAllowedInSlot, type HeroController } from './squad_slots';

export function unlockAndAssignHeroForMap(params: {
  mapNumber: number;
  unlockedHeroes: Set<HeroClass>;
  heroes: Map<HeroSlotId, HeroController>;
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emit?: boolean) => void;
  swapSlots: (fromSlotId: HeroSlotId, toSlotId: HeroSlotId) => void;
}): { heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string } | null {
  const { mapNumber, unlockedHeroes, heroes, setSlot, swapSlots } = params;
  const def = getUnlockDefForMap(mapNumber);
  if (!def || unlockedHeroes.has(def.heroClass)) return null;

  unlockedHeroes.add(def.heroClass);

  let targetSlot: HeroSlotId = def.preferredSlotId;
  if (def.heroClass === 'mage') {
    const preferredOrder: HeroSlotId[] = ['ground_1', 'ground_2', 'ground_3', 'ground_0'];
    targetSlot = preferredOrder.find((s) => !heroes.has(s)) ?? 'ground_1';
  }

  const occupant = heroes.get(targetSlot);
  if (occupant && occupant.heroClass !== def.heroClass) {
    const emptyRelocation = GROUND_SLOT_IDS.find(
      (s) => !heroes.has(s) && isHeroAllowedInSlot(s, occupant.heroClass)
    );
    if (emptyRelocation) {
      swapSlots(targetSlot, emptyRelocation);
    }
  }

  if (heroes.get(targetSlot)?.heroClass !== def.heroClass) {
    setSlot(targetSlot, def.heroClass, false);
  }

  return {
    heroClass: def.heroClass,
    displayName: def.displayName,
    slotId: targetSlot,
    slotLabel: def.slotLabel,
  };
}

export function enqueueLevelUpSkillOffers(params: {
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  teamPassives: Record<TeamPassiveId, number>;
  pendingOffers: PendingSkillOffer[];
  nextOfferSeq: number;
  heroId: string;
  level: number;
  previousLevel?: number;
}): number {
  const { heroes, teamPassives, pendingOffers, heroId, level, previousLevel } = params;
  let { nextOfferSeq } = params;
  const hero = findSquadHeroById(heroes, heroId);
  if (!hero) return nextOfferSeq;

  const maxUnlockLv = getMaxHeroSkillUnlockLevel(hero.heroClass);
  const startLevel = Math.max((previousLevel ?? level - 1) + 1, maxUnlockLv + 1);
  if (level < startLevel) return nextOfferSeq;

  const summary = hero.getSummary();
  for (let lv = startLevel; lv <= level; lv++) {
    const offer = rollRandomSkillOffers({
      offerId: `offer_${nextOfferSeq++}`,
      heroId: hero.id,
      heroClass: hero.heroClass,
      heroLevel: lv,
      usesAmmo: hero.usesAmmo,
      skillLevels: summary.skillLevels ?? {},
      personalPassives: summary.personalPassives,
      teamPassives,
    });
    if (offer) pendingOffers.push(offer);
  }
  return nextOfferSeq;
}

export function purchaseSkillOfferOption(params: {
  bus: EventBus;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  teamPassives: Record<TeamPassiveId, number>;
  pendingOffers: PendingSkillOffer[];
  offerId: string;
  optionId: string;
  totalCopper: number;
  nightsCleared: number;
}): boolean {
  const { bus, heroes, teamPassives, pendingOffers, offerId, optionId, totalCopper, nightsCleared } =
    params;
  const offerIdx = pendingOffers.findIndex((o) => o.offerId === offerId);
  if (offerIdx < 0) return false;
  const option = pendingOffers[offerIdx].options.find((opt) => opt.id === optionId);
  if (!option || totalCopper < option.costCopper) return false;

  let applied = false;
  if (option.category === 'hero_skill') {
    const hero = findSquadHeroById(heroes, option.heroId);
    applied = hero ? hero.upgradeSkillLevel(option.key) : false;
  } else if (option.category === 'personal_passive') {
    const hero = findSquadHeroById(heroes, option.heroId);
    applied = hero ? hero.upgradePersonalPassive(option.key as PersonalPassiveId) : false;
  } else {
    const passiveId = option.key as TeamPassiveId;
    const currentRank = teamPassives[passiveId] ?? 0;
    if (currentRank < MAX_SKILL_LEVEL) {
      teamPassives[passiveId] = currentRank + 1;
      syncHeroExpMultipliers(heroes, getTeamExpMultiplier(nightsCleared, teamPassives));
      applied = true;
    }
  }

  if (!applied) return false;
  bus.emit('economy:add_copper', { amount: -option.costCopper });
  pendingOffers.splice(offerIdx, 1);
  return true;
}
