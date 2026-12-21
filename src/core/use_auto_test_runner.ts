import { useEffect, useRef, useState, type RefObject } from 'react';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass } from '../shared/types';
import { runAutoCastleMaintenance, runAutoSkillOffersForHero } from './auto_test_runner';
import type { GameEngineInstance, MapClearUiState, SquadUiState } from './engine_types';

interface UseAutoTestRunnerParams {
  engineRef: RefObject<GameEngineInstance | null>;
  squadUi: SquadUiState;
  activeHeroClass: HeroClass | null;
  totalCopper: number;
  mapClearState: MapClearUiState | null;
  castleSession: { nextMapNumber: number; completedAllMaps: boolean } | null;
  isDefeated: boolean;
  setMapClearState: (next: MapClearUiState | null) => void;
  setCastleSession: (next: { nextMapNumber: number; completedAllMaps: boolean } | null) => void;
}

export function useAutoTestRunner(params: UseAutoTestRunnerParams): void {
  const {
    engineRef,
    squadUi,
    activeHeroClass,
    totalCopper,
    mapClearState,
    castleSession,
    isDefeated,
    setMapClearState,
    setCastleSession,
  } = params;

  const copperRef = useRef(totalCopper);
  copperRef.current = totalCopper;
  const heroClassRef = useRef(activeHeroClass);
  heroClassRef.current = activeHeroClass;
  const [enabled, setEnabled] = useState(() => Boolean(runtimeConfig.progression.autoTestRun));

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setEnabled(Boolean(runtimeConfig.progression.autoTestRun));
    return engine.bus.on('settings:updated', () => {
      setEnabled(Boolean(runtimeConfig.progression.autoTestRun));
    });
  }, [engineRef, mapClearState, castleSession, squadUi.activeHeroId]);

  useEffect(() => {
    if (!enabled || isDefeated) return;
    const engine = engineRef.current;
    if (!engine || squadUi.pendingSkillOffers.length === 0) return;
    runAutoSkillOffersForHero(engine.bus, squadUi.pendingSkillOffers, squadUi.activeHeroId, totalCopper);
  }, [enabled, isDefeated, engineRef, squadUi.pendingSkillOffers, squadUi.activeHeroId, totalCopper]);

  useEffect(() => {
    if (!enabled || isDefeated) return;
    const session = mapClearState
      ? { nextMapNumber: mapClearState.nextMapNumber, completedAllMaps: mapClearState.completedAllMaps }
      : castleSession;
    if (!session) return;

    const timer = window.setTimeout(() => {
      const engine = engineRef.current;
      if (!engine || !runtimeConfig.progression.autoTestRun) return;
      runAutoCastleMaintenance(engine, heroClassRef.current, copperRef.current);
      setMapClearState(null);
      setCastleSession(null);
      if (!session.completedAllMaps) {
        engine.bus.emit('castle:continue_next_map', { nextMapNumber: session.nextMapNumber });
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [enabled, isDefeated, mapClearState, castleSession, engineRef, setMapClearState, setCastleSession]);
}
