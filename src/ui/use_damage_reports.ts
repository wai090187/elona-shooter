import { useEffect, useState, type RefObject } from 'react';
import type { GameEngineInstance } from '../core/engine_types';
import type { HeroDamageReport } from '../features/combat/damage_tracker';

export function useDamageReports(
  engineRef: RefObject<GameEngineInstance | null>,
  damageSummaryOpen: boolean
) {
  const [damageReports, setDamageReports] = useState<HeroDamageReport[]>([]);

  useEffect(() => {
    if (!damageSummaryOpen) return;
    const sync = () => setDamageReports(engineRef.current?.damageTracker.getReports() ?? []);
    sync();
    const timer = window.setInterval(sync, 250);
    return () => window.clearInterval(timer);
  }, [damageSummaryOpen, engineRef]);

  const resetDamageReports = () => {
    engineRef.current?.damageTracker.reset();
    setDamageReports(engineRef.current?.damageTracker.getReports() ?? []);
  };

  return { damageReports, resetDamageReports };
}
