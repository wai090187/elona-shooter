import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroSlotId, HeroSummary, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import {
  getPersonalPassiveUpgradeCost,
  getTeamCoinMultiplier,
  getTeamExpMultiplier,
  getTeamPassiveUpgradeCost,
  syncHeroExpMultipliers,
} from './squad_passives';
import { ALL_SLOT_IDS, type HeroController } from './squad_slots';

export function stepSquadHeroes(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  dt: number,
  state: { reviveUiThrottle: number; expUiSyncDirty: boolean }
): boolean {
  let anyReviving = false;
  let anyTransitioned = false;
  for (const hero of heroes.values()) {
    const wasAlive = hero.isAlive();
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
  const cost = getTeamPassiveUpgradeCost(passiveId, teamPassives[passiveId] ?? 0);
  if (totalCopper < cost) return false;
  bus.emit('economy:add_copper', { amount: -cost });
  teamPassives[passiveId]++;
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
  nightsCleared: number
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
  });
}

export function resetSquadHeroesProgress(heroes: ReadonlyMap<HeroSlotId, HeroController>): void {
  for (const hero of heroes.values()) {
    hero.resetProgress();
    hero.setExpMultiplier(1);
  }
}

