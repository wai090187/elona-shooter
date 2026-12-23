import type { EventBus } from '../../shared/event_bus';
import { MAX_SKILL_LEVEL, type PendingSkillOffer } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import {
  getPersonalPassiveUpgradeCost,
  getTeamCoinMultiplier,
  getTeamExpMultiplier,
  getTeamPassiveUpgradeCost,
  syncHeroExpMultipliers,
} from './squad_passives';
import { ALL_SLOT_IDS, type HeroController } from './squad_slots';
import { stepHeroBurnDots, type HeroBurnDot } from './squad_enemy_effects';
import { applyHeroDamage } from './squad_defense_routing';

export function stepSquadHeroes(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  dt: number,
  state: { reviveUiThrottle: number; expUiSyncDirty: boolean; stunTimers?: Map<string, number>; burnDots?: Map<string, HeroBurnDot> },
  bus?: EventBus
): boolean {
  let anyReviving = false;
  let anyTransitioned = false;
  if (bus && stepHeroBurnDots(bus, heroes, state.burnDots, dt, (h, dmg) => applyHeroDamage(bus, h, dmg, 'magic'))) {
    anyTransitioned = true;
  }
  for (const hero of heroes.values()) {
    const wasAlive = hero.isAlive();
    const stunRem = state.stunTimers?.get(hero.id) ?? 0;
    if (wasAlive && stunRem > 0) {
      const next = stunRem - dt;
      if (next <= 0) state.stunTimers?.delete(hero.id);
      else state.stunTimers?.set(hero.id, next);
      continue;
    }
    hero.update(dt);
    const nowAlive = hero.isAlive();
    if (!nowAlive) anyReviving = true;
    if (wasAlive !== nowAlive) anyTransitioned = true;
  }

  if (anyTransitioned || state.expUiSyncDirty) {
    state.reviveUiThrottle = 0;
    state.expUiSyncDirty = false;
    return true;
  }
  if (anyReviving) {
    state.reviveUiThrottle += dt;
    if (state.reviveUiThrottle >= 0.2) {
      state.reviveUiThrottle = 0;
      return true;
    }
    return false;
  }
  state.reviveUiThrottle = 0;
  return false;
}

export function upgradeSquadTeamPassive(
  bus: EventBus,
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  teamPassives: Record<TeamPassiveId, number>,
  passiveId: TeamPassiveId,
  totalCopper: number,
  nightsCleared: number
): boolean {
  const currentRank = teamPassives[passiveId] ?? 0;
  if (currentRank >= MAX_SKILL_LEVEL) return false;
  const cost = getTeamPassiveUpgradeCost(passiveId, currentRank);
  if (totalCopper < cost) return false;
  bus.emit('economy:add_copper', { amount: -cost });
  teamPassives[passiveId] = currentRank + 1;
  syncHeroExpMultipliers(heroes, getTeamExpMultiplier(nightsCleared, teamPassives));
  return true;
}

export function upgradeSquadPersonalPassive(
  bus: EventBus,
  hero: HeroController | undefined,
  passiveId: PersonalPassiveId,
  totalCopper: number
): boolean {
  if (!hero) return false;
  const summary = hero.getSummary();
  if (runtimeConfig.passives.personal[passiveId].ammoOnly && !summary.usesAmmo) return false;
  const cost = getPersonalPassiveUpgradeCost(passiveId, summary.personalPassives[passiveId]);
  if (totalCopper < cost || !hero.upgradePersonalPassive(passiveId)) return false;
  bus.emit('economy:add_copper', { amount: -cost });
  return true;
}

export function emitSquadSnapshot(
  bus: EventBus,
  heroesMap: ReadonlyMap<HeroSlotId, HeroController>,
  activeHeroId: string,
  teamPassives: Record<TeamPassiveId, number>,
  nightsCleared: number,
  unlockedHeroes: ReadonlySet<HeroClass>,
  pendingSkillOffers: readonly PendingSkillOffer[]
): void {
  const heroes: HeroSummary[] = [];
  for (const slotId of ALL_SLOT_IDS) {
    const hero = heroesMap.get(slotId);
    if (hero) heroes.push(hero.getSummary());
  }
  bus.emit('squad:updated', {
    heroes,
    activeHeroId,
    teamPassives: { ...teamPassives },
    nightsCleared,
    expMultiplier: getTeamExpMultiplier(nightsCleared, teamPassives),
    coinMultiplier: getTeamCoinMultiplier(nightsCleared, teamPassives),
    unlockedHeroes: Array.from(unlockedHeroes),
    pendingSkillOffers: pendingSkillOffers.map((offer) => ({
      ...offer,
      options: offer.options.map((opt) => ({ ...opt })),
    })),
  });
}

export function resetSquadHeroesProgress(
  heroes: Map<HeroSlotId, HeroController>,
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate?: boolean) => void,
  selectHero: (heroId: string) => void
): void {
  for (const slotId of ALL_SLOT_IDS) {
    if (slotId !== 'ground_0' && heroes.has(slotId)) setSlot(slotId, null, false);
  }
  const g0 = heroes.get('ground_0');
  if (!g0 || g0.heroClass !== 'archer') setSlot('ground_0', 'archer', false);
  for (const hero of heroes.values()) {
    hero.resetProgress();
    hero.setExpMultiplier(1);
  }
  const archer = heroes.get('ground_0');
  if (archer) selectHero(archer.id);
}

