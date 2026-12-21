import levelStats from './stats.json';
import { TOTAL_MAPS } from './map_progression';
import { runtimeConfig } from '../../shared/runtime_config';
import {
  buildStageProgressPayload,
  createInitialStageState,
  getSpawnLaneY,
  loadStagePhase,
  type StageProgressionState,
  type StageStepCallbacks,
} from './stage_spawn_helpers';

export {
  buildStageProgressPayload,
  createInitialStageState,
  getSpawnLaneY,
  loadStagePhase,
  type StageProgressionState,
  type StageStepCallbacks,
};

export function stepStageProgression(
  state: StageProgressionState,
  dt: number,
  totalActive: number,
  cb: StageStepCallbacks
): void {
  if (state.completedAllMaps || state.awaitingCastleContinue) return;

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
      const totalMaps = Math.max(1, runtimeConfig.progression.totalMaps || TOTAL_MAPS);
      state.awaitingCastleContinue = true;
      if (state.currentMapPlan.mapNumber >= totalMaps) {
        state.completedAllMaps = true;
        cb.spawnBanner(`ALL ${totalMaps} MAPS CLEARED!`, '#fde047', 2.0, 46);
      } else {
        cb.spawnBanner(`MAP ${state.currentMapPlan.mapNumber} CLEAR!`, '#fde047', 2.0, 46);
      }
      cb.bus.emit('level:map_cleared', { mapNumber: state.currentMapPlan.mapNumber });
      cb.emitProgress();
    }
  }
}
