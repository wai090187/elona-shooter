import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroSlotId } from '../../shared/types';
import type { HeroController } from './squad_slots';

export interface SquadCastleState {
  castleMaxHp: number;
  castleHp: number;
  wallHpBonusPercent: number;
  wallDrPercent: number;
  wallAutoRepairPerPhase: number;
}

export function syncSquadCastleUpgrades(
  state: SquadCastleState,
  _heroes: ReadonlyMap<HeroSlotId, HeroController>,
  emitCastleUpdated: () => void,
  hpPct?: number,
  drPct?: number,
  autoRepair?: number
): boolean {
  if (typeof hpPct === 'number') state.wallHpBonusPercent = Math.max(0, hpPct);
  if (typeof drPct === 'number') state.wallDrPercent = Math.min(95, Math.max(0, drPct));
  if (typeof autoRepair === 'number') state.wallAutoRepairPerPhase = Math.max(0, autoRepair);

  const baseMax = Math.max(1, runtimeConfig.progression.castleMaxHp ?? 50);
  const nextMax = Math.max(1, Math.round(baseMax * (1 + state.wallHpBonusPercent / 100)));
  if (nextMax !== state.castleMaxHp) {
    const delta = nextMax - state.castleMaxHp;
    state.castleMaxHp = nextMax;
    state.castleHp = state.castleHp <= 0 ? 0 : Math.min(nextMax, Math.max(1, state.castleHp + (delta > 0 ? delta : 0)));
    emitCastleUpdated();
  }

  return false;
}

export function repairSquadCastleWall(
  bus: EventBus,
  state: SquadCastleState,
  totalCopper: number,
  emitCastleUpdated: () => void
): boolean {
  const missing = Math.max(0, Math.round(state.castleMaxHp - state.castleHp));
  if (missing <= 0) return false;
  const cost = Math.max(0, Math.ceil(missing * Math.max(0, runtimeConfig.castle.repairCostPerHp)));
  if (totalCopper < cost) return false;
  if (cost > 0) bus.emit('economy:add_copper', { amount: -cost });
  state.castleHp = state.castleMaxHp;
  emitCastleUpdated();
  bus.emit('castle:repaired', { amount: missing, hp: state.castleHp, maxHp: state.castleMaxHp, cost });
  return true;
}

export function resetSquadCastleWall(state: SquadCastleState, emitCastleUpdated: () => void): void {
  const baseMax = Math.max(1, Math.round(runtimeConfig.progression.castleMaxHp ?? 50));
  state.castleMaxHp = Math.max(1, Math.round(baseMax * (1 + state.wallHpBonusPercent / 100)));
  state.castleHp = state.castleMaxHp;
  emitCastleUpdated();
}
