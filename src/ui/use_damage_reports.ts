import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { GameEngineInstance } from '../core/engine_types';
import type { HeroDamageReport, MapDamageSummary } from '../features/combat/damage_tracker';

export function useDamageReports(
  engineRef: RefObject<GameEngineInstance | null>,
  damageSummaryOpen: boolean
) {
  const [selectedMap, setSelectedMap] = useState<number | 'all'>('all');
  const [damageReports, setDamageReports] = useState<HeroDamageReport[]>([]);
  const [mapSummaries, setMapSummaries] = useState<MapDamageSummary[]>([]);
  const [currentMapNumber, setCurrentMapNumber] = useState(1);

  const syncReports = useCallback(() => {
    const tracker = engineRef.current?.damageTracker;
    if (!tracker) return;
    const summaries = tracker.getMapSummaries();
    const activeFilter =
      selectedMap === 'all' || summaries.some((m) => m.mapNumber === selectedMap)
        ? selectedMap
        : 'all';
    if (activeFilter !== selectedMap) setSelectedMap(activeFilter);
    setMapSummaries(summaries);
    setCurrentMapNumber(tracker.getCurrentMapNumber());
    setDamageReports(tracker.getReports(activeFilter));
  }, [engineRef, selectedMap]);

  useEffect(() => {
    if (!damageSummaryOpen) return;
    syncReports();
    const timer = window.setInterval(syncReports, 250);
    return () => window.clearInterval(timer);
  }, [damageSummaryOpen, syncReports]);

  const resetDamageReports = () => {
    engineRef.current?.damageTracker.reset();
    setSelectedMap('all');
    syncReports();
  };

  return {
    reports: damageReports,
    mapSummaries,
    currentMapNumber,
    selectedMap,
    onSelectMap: setSelectedMap,
    onResetStats: resetDamageReports,
  };
}
