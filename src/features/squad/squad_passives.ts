import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import type { HeroController } from './squad_slots';

export function createInitialTeamPassives(): Record<TeamPassiveId, number> {
  return {
    cook: 1,
    insurance: 1,
    rich: 1,
    heal: 1,
    shield: 0,
  };
}

export function getTeamPassiveUpgradeCost(passiveId: TeamPassiveId, rank: number): number {
  const meta = runtimeConfig.passives.team[passiveId];
  const baseRank = passiveId === 'shield' ? 0 : 1;
  return meta.baseCostCopper + Math.max(0, rank - baseRank) * (meta.costStepCopper ?? 10);
}

export function getPersonalPassiveUpgradeCost(
  passiveId: PersonalPassiveId,
  currentRank: number
): number {
  const meta = runtimeConfig.passives.personal[passiveId];
  return meta.baseCostCopper + currentRank * (meta.costStepCopper ?? 10);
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
