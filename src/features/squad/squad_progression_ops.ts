import type { EventBus } from '../../shared/event_bus';
import {
  getMaxHeroSkillUnlockLevel,
  rollRandomSkillOffers,
  type PendingSkillOffer,
} from '../../shared/progression';
import type { HeroSlotId, TeamPassiveId } from '../../shared/types';
import { applySkillOfferOption, autoPickHeroLevelUpSkill } from './squad_auto_skill_pick';
import { findSquadHeroById } from './squad_slot_layout';
import type { HeroController } from './squad_slots';

export { unlockAndAssignHeroForMap, unlockAndAssignHeroesUpToMap } from './squad_unlock_ops';

export function enqueueLevelUpSkillOffers(params: {
  bus: EventBus;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  teamPassives: Record<TeamPassiveId, number>;
  pendingOffers: PendingSkillOffer[];
  nextOfferSeq: number;
  activeHeroId: string;
  nightsCleared: number;
  heroId: string;
  level: number;
  previousLevel?: number;
  rng?: () => number;
}): { nextOfferSeq: number; didAutoPick: boolean } {
  const {
    bus,
    heroes,
    teamPassives,
    pendingOffers,
    activeHeroId,
    nightsCleared,
    heroId,
    level,
    previousLevel,
    rng,
  } = params;
  let { nextOfferSeq } = params;
  let didAutoPick = false;
  const hero = findSquadHeroById(heroes, heroId);
  if (!hero) return { nextOfferSeq, didAutoPick };

  const maxUnlockLv = getMaxHeroSkillUnlockLevel(hero.heroClass);
  const startLevel = Math.max((previousLevel ?? level - 1) + 1, maxUnlockLv + 1);
  if (level < startLevel) return { nextOfferSeq, didAutoPick };

  const isSelectedHero = hero.id === activeHeroId;
  for (let lv = startLevel; lv <= level; lv++) {
    const offerId = `offer_${nextOfferSeq++}`;
    if (isSelectedHero) {
      const summary = hero.getSummary();
      const offer = rollRandomSkillOffers(
        {
          offerId,
          heroId: hero.id,
          heroClass: hero.heroClass,
          heroLevel: lv,
          usesAmmo: hero.usesAmmo,
          skillLevels: summary.skillLevels ?? {},
          personalPassives: summary.personalPassives,
          teamPassives,
        },
        rng
      );
      if (offer) pendingOffers.push(offer);
    } else if (
      autoPickHeroLevelUpSkill({
        bus,
        hero,
        heroes,
        teamPassives,
        level: lv,
        nightsCleared,
        offerId,
        rng,
      })
    ) {
      didAutoPick = true;
    }
  }
  return { nextOfferSeq, didAutoPick };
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

  const applied = applySkillOfferOption({ heroes, teamPassives, option, nightsCleared });
  if (!applied) return false;
  bus.emit('economy:add_copper', { amount: -option.costCopper });
  pendingOffers.splice(offerIdx, 1);
  return true;
}
