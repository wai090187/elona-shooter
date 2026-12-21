import type { EventBus } from '../../shared/event_bus';
import {
  MAX_SKILL_LEVEL,
  rollRandomSkillOffers,
  type SkillOfferOption,
} from '../../shared/progression';
import type { HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { getTeamExpMultiplier, syncHeroExpMultipliers } from './squad_passives';
import { findSquadHeroById } from './squad_slot_layout';
import type { HeroController } from './squad_slots';

export function applySkillOfferOption(params: {
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  teamPassives: Record<TeamPassiveId, number>;
  option: SkillOfferOption;
  nightsCleared: number;
}): boolean {
  const { heroes, teamPassives, option, nightsCleared } = params;
  if (option.category === 'hero_skill') {
    const hero = findSquadHeroById(heroes, option.heroId);
    return hero ? hero.upgradeSkillLevel(option.key) : false;
  }
  if (option.category === 'personal_passive') {
    const hero = findSquadHeroById(heroes, option.heroId);
    return hero ? hero.upgradePersonalPassive(option.key as PersonalPassiveId) : false;
  }
  const passiveId = option.key as TeamPassiveId;
  const currentRank = teamPassives[passiveId] ?? 0;
  if (currentRank >= MAX_SKILL_LEVEL) return false;
  teamPassives[passiveId] = currentRank + 1;
  syncHeroExpMultipliers(heroes, getTeamExpMultiplier(nightsCleared, teamPassives));
  return true;
}

export function autoPickHeroLevelUpSkill(params: {
  bus: EventBus;
  hero: HeroController;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  teamPassives: Record<TeamPassiveId, number>;
  level: number;
  nightsCleared: number;
  offerId: string;
  rng?: () => number;
}): boolean {
  const {
    bus,
    hero,
    heroes,
    teamPassives,
    level,
    nightsCleared,
    offerId,
    rng = Math.random,
  } = params;
  const summary = hero.getSummary();
  const offer = rollRandomSkillOffers(
    {
      offerId,
      heroId: hero.id,
      heroClass: hero.heroClass,
      heroLevel: level,
      usesAmmo: hero.usesAmmo,
      skillLevels: summary.skillLevels ?? {},
      personalPassives: summary.personalPassives,
      teamPassives,
    },
    rng
  );
  if (!offer || offer.options.length === 0) return false;

  const pickedIdx = Math.min(
    offer.options.length - 1,
    Math.max(0, Math.floor(rng() * offer.options.length))
  );
  const picked = offer.options[pickedIdx];
  const applied = applySkillOfferOption({
    heroes,
    teamPassives,
    option: picked,
    nightsCleared,
  });
  if (!applied) return false;

  bus.emit('squad:auto_skill_picked', {
    heroId: hero.id,
    label: picked.label,
    nextLevel: picked.nextLevel,
    x: summary.x,
    y: summary.y,
  });
  return true;
}
