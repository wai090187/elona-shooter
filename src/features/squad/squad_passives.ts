import { getPersonalPassiveUpgradeCost, getTeamPassiveUpgradeCost } from '../../shared/progression';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroSlotId, TeamPassiveId } from '../../shared/types';
import type { HeroController } from './squad_slots';

export { getPersonalPassiveUpgradeCost, getTeamPassiveUpgradeCost };

export function createInitialTeamPassives(): Record<TeamPassiveId, number> {
  return {
    cook: 1,
    insurance: 1,
    rich: 1,
    heal: 1,
    shield: 0,
    focus: 0,
    defender: 0,
    threat: 0,
    reflect: 0,
  };
}

export function getTeamExpMultiplier(
  nightsCleared: number,
  teamPassives: Record<TeamPassiveId, number>
): number {
  const step = (runtimeConfig.passives.team.cook.stepPercent ?? 5) / 100;
  return 1 + nightsCleared * step * teamPassives.cook;
}

export function getTeamCoinMultiplier(
  nightsCleared: number,
  teamPassives: Record<TeamPassiveId, number>
): number {
  const step = (runtimeConfig.passives.team.rich.stepPercent ?? 5) / 100;
  return 1 + nightsCleared * step * teamPassives.rich;
}

export function syncHeroExpMultipliers(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  multiplier: number
): void {
  for (const hero of heroes.values()) {
    hero.setExpMultiplier(multiplier);
  }
}

export function applyPhaseStartShield(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  shieldRank: number
): boolean {
  const shieldStep = (runtimeConfig.passives.team.shield.stepPercent ?? 5) / 100;
  const shieldFrac = shieldStep * shieldRank;
  if (shieldFrac <= 0) return false;
  for (const hero of heroes.values()) {
    hero.applyPhaseShield(shieldFrac);
  }
  return true;
}

export function applyPhaseClearHeal(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  healRank: number
): boolean {
  const healStep = (runtimeConfig.passives.team.heal.stepPercent ?? 5) / 100;
  const healFrac = healStep * healRank;
  if (healFrac <= 0) return false;
  for (const hero of heroes.values()) {
    hero.applyPhaseHeal(healFrac);
  }
  return true;
}

export function applyNewMapFullHeal(
  heroes: ReadonlyMap<HeroSlotId, HeroController>
): boolean {
  let healed = false;
  for (const hero of heroes.values()) {
    if (!hero.isAlive()) {
      hero.revive();
      healed = true;
    } else {
      const sum = hero.getSummary();
      if (sum.hp < sum.maxHp) {
        hero.applyPhaseHeal(1);
        healed = true;
      }
    }
  }
  return healed;
}
