import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import { generateMapPlan, rollPhaseSpawnQueue, TOTAL_MAPS, type MapPlan } from './map_progression';
import type { EventBus } from '../../shared/event_bus';
import type { EnemyKind, GameEvents } from '../../shared/types';

export interface StageProgressionState {
  currentMapPlan: MapPlan;
  phaseIndex: number;
  currentPhaseQueue: EnemyKind[];
  currentPhaseTotal: number;
  mapDefeatedCount: number;
  breakRemaining: number;
  breakEmitThrottle: number;
  completedAllMaps: boolean;
  awaitingCastleContinue: boolean;
  spawnTimer: number;
}

export interface StageStepCallbacks {
  bus: EventBus;
  emitSpawn: (kind: EnemyKind, x: number, y: number) => void;
  spawnBanner: (text: string, color: string, lifetime: number, yOffset?: number) => void;
  startNextMap: (mapNumber: number) => void;
  emitProgress: () => void;
}

export function createInitialStageState(): StageProgressionState {
  return {
    currentMapPlan: generateMapPlan(1),
    phaseIndex: 0,
    currentPhaseQueue: [],
    currentPhaseTotal: 0,
    mapDefeatedCount: 0,
    breakRemaining: 0,
    breakEmitThrottle: 0,
    completedAllMaps: false,
    awaitingCastleContinue: false,
    spawnTimer: 0.5,
  };
}

export function loadStagePhase(state: StageProgressionState): void {
  const phase = state.currentMapPlan.phases[state.phaseIndex];
  if (!phase) {
    state.currentPhaseQueue = [];
    state.currentPhaseTotal = 0;
    return;
  }
  state.currentPhaseQueue = rollPhaseSpawnQueue(phase, state.currentMapPlan.unlockedRegularKinds);
  state.currentPhaseTotal = state.currentPhaseQueue.length;
  state.spawnTimer = 0.4;
}

export function getSpawnLaneY(kind: EnemyKind): number {
  if (kind === 'bird' || kind === 'bird_big') return levelStats.laneTopY - 12;
  const laneRows = [
    squadStats.slots.ground_0.y,
    squadStats.slots.ground_1.y,
    squadStats.slots.ground_2.y,
    squadStats.slots.ground_3.y,
  ];
  return laneRows[Math.floor(Math.random() * laneRows.length)];
}

export function buildStageProgressPayload(
  state: StageProgressionState,
  totalAlive: number
): GameEvents['level:stage_progress'] {
  const phase = state.currentMapPlan.phases[state.phaseIndex];
  const mapTotal = state.currentMapPlan.totalRegularCount + (state.currentMapPlan.bossKind ? 1 : 0);
  return {
    mapNumber: state.currentMapPlan.mapNumber,
    totalMaps: TOTAL_MAPS,
    phaseIndex: state.phaseIndex + 1,
    totalPhases: state.currentMapPlan.phases.length,
    phaseRemaining: state.currentPhaseQueue.length + totalAlive,
    phaseTotal: state.currentPhaseTotal,
    mapRemaining: Math.max(0, mapTotal - state.mapDefeatedCount),
    mapTotal,
    breakRemaining: state.breakRemaining,
    hasBossInPhase: Boolean(phase?.bossKind),
    completedAllMaps: state.completedAllMaps,
  };
}
