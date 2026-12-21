import {
  SAVE_VERSION,
  type GameSaveData,
  type SaveSlotEntry,
  type SaveSlotSummary,
} from '../shared/save_types';
import type { GameEngineInstance } from './engine_types';
import { getLastUsedSlotId, isValidSlotId, readSaveSlot, writeSaveSlot } from './save_storage';

export type SaveableEngine = Pick<
  GameEngineInstance,
  'bus' | 'stage' | 'squad' | 'castle' | 'mercenaries'
>;

export function captureGameSave(engine: SaveableEngine): GameSaveData {
  return {
    version: SAVE_VERSION,
    stage: engine.stage.exportSaveData(),
    squad: engine.squad.exportSaveData(),
    castle: engine.castle.exportSaveData(),
    mercenaries: engine.mercenaries.exportSaveData(),
  };
}

export function buildSaveSummary(data: GameSaveData): SaveSlotSummary {
  const activeHero = data.squad.heroes.find((h) => h.id === data.squad.activeHeroId) ?? data.squad.heroes[0];
  return {
    mapNumber: data.stage.mapNumber,
    totalCopper: data.stage.totalCopper,
    castleHp: data.squad.castleHp,
    castleMaxHp: data.squad.castleMaxHp,
    heroCount: data.squad.heroes.length,
    mercCount: data.mercenaries.hired.length,
    activeHeroClass: activeHero?.heroClass ?? 'archer',
  };
}

export function applyGameSave(engine: SaveableEngine, save: GameSaveData): void {
  // Pause and clear stale combat/level entities before replaying state.
  engine.bus.emit('input:toggle_pause', { paused: true });
  engine.castle.restoreSaveData(save.castle);
  engine.stage.restoreSaveData(save.stage);
  // Restore mercenaries and squad AFTER startMap so phase_started cannot double-charge salary,
  // auto-unlock removed heroes, or alter saved HP/shields.
  engine.mercenaries.restoreSaveData(save.mercenaries);
  engine.squad.restoreSaveData(save.squad);
  engine.bus.emit('input:toggle_pause', { paused: false });
}

export function saveGameToSlot(
  engine: SaveableEngine,
  slotId: number,
  label?: string,
  isQuickSave = false
): SaveSlotEntry | null {
  if (!isValidSlotId(slotId)) return null;
  const data = captureGameSave(engine);
  const summary = buildSaveSummary(data);
  const cleanLabel = label?.trim() || (isQuickSave ? `Quick Save · Map ${summary.mapNumber}` : `Map ${summary.mapNumber}`);
  const entry: SaveSlotEntry = {
    slotId,
    savedAt: Date.now(),
    label: cleanLabel,
    isQuickSave,
    summary,
    data,
  };
  return writeSaveSlot(entry) ? entry : null;
}

export function quickSaveGame(engine: SaveableEngine): SaveSlotEntry | null {
  const targetSlot = getLastUsedSlotId();
  return saveGameToSlot(engine, targetSlot, undefined, true);
}

export function loadGameFromSlot(engine: SaveableEngine, slotId: number): SaveSlotEntry | null {
  const entry = readSaveSlot(slotId);
  if (!entry) return null;
  applyGameSave(engine, entry.data);
  return entry;
}
