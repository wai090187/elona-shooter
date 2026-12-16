import levelStats from './stats.json';
import squadStats from '../squad/stats.json';
import {
  generateMapPlan,
  rollPhaseSpawnQueue,
  TOTAL_MAPS,
  type MapPlan,
} from './map_progression';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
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
  spawnTimer: number;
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
  if (kind === 'bird' || kind === 'bird_big') {
    return levelStats.laneTopY - 12;
  }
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
  const mapTotal =
    state.currentMapPlan.totalRegularCount + (state.currentMapPlan.bossKind ? 1 : 0);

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

export interface StageStepCallbacks {
  bus: EventBus;
  emitSpawn: (kind: EnemyKind, x: number, y: number) => void;
  spawnBanner: (text: string, color: string, lifetime: number, yOffset?: number) => void;
  startNextMap: (mapNumber: number) => void;
  emitProgress: () => void;
}

export function stepStageProgression(
  state: StageProgressionState,
  dt: number,
  totalActive: number,
  cb: StageStepCallbacks
): void {
  if (state.completedAllMaps) return;

  if (state.breakRemaining > 0) {
    state.breakRemaining = Math.max(0, state.breakRemaining - dt);
    state.breakEmitThrottle -= dt;
    if (state.breakEmitThrottle <= 0 || state.breakRemaining <= 0) {
      state.breakEmitThrottle = 0.25;
      cb.emitProgress();
    }
    if (state.breakRemaining <= 0) {
      state.phaseIndex++;
      loadStagePhase(state);
      cb.bus.emit('level:phase_started', {
        mapNumber: state.currentMapPlan.mapNumber,
        phaseIndex: state.phaseIndex + 1,
      });
      if (state.currentMapPlan.phases[state.phaseIndex]?.bossKind) {
        cb.spawnBanner('BOSS PHASE!', '#f87171', 1.3, 46);
      }
      cb.emitProgress();
    }
    return;
  }

  if (state.currentPhaseQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && totalActive < levelStats.targetDummy.maxActive) {
      const kind = state.currentPhaseQueue.shift()!;
      cb.emitSpawn(kind, levelStats.spawnX, getSpawnLaneY(kind));
      state.spawnTimer = levelStats.targetDummy.spawnInterval;
      cb.emitProgress();
    }
    return;
  }

  if (totalActive === 0) {
    cb.bus.emit('level:phase_cleared', {
      mapNumber: state.currentMapPlan.mapNumber,
      phaseIndex: state.phaseIndex + 1,
    });
    if (state.phaseIndex + 1 < state.currentMapPlan.phases.length) {
      state.breakRemaining = runtimeConfig.progression.phaseBreakSeconds;
      state.breakEmitThrottle = 0;
      cb.spawnBanner(
        `Phase ${state.phaseIndex + 1} Clear · Nghỉ ${runtimeConfig.progression.phaseBreakSeconds}s`,
        '#7dd3fc',
        1.3,
        42
      );
      cb.emitProgress();
    } else {
      cb.bus.emit('level:map_cleared', { mapNumber: state.currentMapPlan.mapNumber });
      if (state.currentMapPlan.mapNumber < TOTAL_MAPS) {
        cb.startNextMap(state.currentMapPlan.mapNumber + 1);
      } else {
        state.completedAllMaps = true;
        cb.spawnBanner('ALL 20 MAPS CLEARED!', '#fde047', 2.0, 46);
        cb.emitProgress();
      }
    }
  }
}
