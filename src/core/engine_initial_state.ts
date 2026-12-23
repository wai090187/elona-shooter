import squadStats from '../features/squad/stats.json';
import type { CastleStateSnapshot } from '../shared/castle_types';
import type { MercenaryStateSnapshot } from '../shared/mercenary_types';
import { INITIAL_UNLOCKED_HEROES } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { CurrencyUi, StageProgressUi } from '../ui/hud';
import type { PlayerUiState, SquadUiState } from './engine_types';

export function createInitialPlayerUi(): PlayerUiState {
  return {
    id: 'main_archer_1', heroClass: 'archer', state: 'idle', frameIndex: 0, totalFrames: 6,
    hp: runtimeConfig.archer.maxHp, maxHp: runtimeConfig.archer.maxHp, shield: 0, maxShield: runtimeConfig.archer.maxHp,
    level: 1, exp: 0, expToNextLevel: runtimeConfig.archer.expBase ?? 100, ammo: 0, maxAmmo: 0, reloadRemaining: 0,
    cooldowns: {}, skillLevels: {},
  };
}

export function createInitialSquadUi(): SquadUiState {
  return {
    heroes: [], slots: [], activeHeroId: '',
    teamPassives: { cook: 1, insurance: 1, rich: 1, heal: 1, shield: 0, focus: 0, defender: 0, threat: 0, reflect: 0 },
    nightsCleared: 0, expMultiplier: 1, coinMultiplier: 1,
    unlockedHeroes: [...INITIAL_UNLOCKED_HEROES], pendingSkillOffers: [],
  };
}

export function createInitialStageProgress(): StageProgressUi {
  return {
    mapNumber: 1, totalMaps: 40, phaseIndex: 1, totalPhases: 3,
    phaseRemaining: 7, phaseTotal: 7, mapRemaining: 20, mapTotal: 20,
    breakRemaining: 0, hasBossInPhase: false, completedAllMaps: false,
  };
}

export function createInitialCurrency(): CurrencyUi {
  return { totalCopper: squadStats.startingCopper, gold: 0, silver: 5, copper: 0 };
}

export function createInitialCastleSnapshot(): CastleStateSnapshot {
  return {
    upgrades: { wall_hp: 0, wall_dr: 0, weapon_slots: 0, wall_repair_phase: 0, merc_max_hired: 0, merc_stats: 0, merc_shop_slots: 0, merc_min_roll: 0 },
    wallHpBonusPercent: 0, wallDamageReductionPercent: 0, wallAutoRepairPerPhase: 0,
    weaponSlotCount: runtimeConfig.castle.baseWeaponSlots, armorSlotCount: runtimeConfig.castle.armorShopSlots,
    weaponOffers: [], armorOffers: [], equippedByHero: {}, shopMapNumber: 0,
  };
}

export function createInitialMercenarySnapshot(): MercenaryStateSnapshot {
  return {
    maxHired: runtimeConfig.mercenaries.baseMaxHired, shopSlotCount: runtimeConfig.mercenaries.baseShopSlots,
    rollMinPercent: runtimeConfig.mercenaries.baseRollMinPercent, rollMaxPercent: runtimeConfig.mercenaries.baseRollMaxPercent,
    statBonusPercent: 0, totalDailySalary: 0, offers: [], hired: [],
  };
}
