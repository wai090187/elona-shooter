import { useEffect, useRef, useState } from 'react';
import type { HeroClass, HeroSlotId, HeroSummary } from '../shared/types';
import {
  createSquadProgressBaseline,
  detectSquadCelebrations,
  type SquadCelebrationEvent,
} from './squad_celebration_detector';

const CELEBRATION_DURATION_MS = 1100;

export function useSquadCelebrations(
  heroes: readonly HeroSummary[],
  unlockedHeroes: readonly HeroClass[],
  onTierUpgradeSound?: () => void
): ReadonlyMap<HeroSlotId, SquadCelebrationEvent> {
  const baselineRef = useRef(createSquadProgressBaseline());
  const seqRef = useRef(1);
  const timersRef = useRef<Map<HeroSlotId, number>>(new Map());
  const soundCbRef = useRef(onTierUpgradeSound);
  soundCbRef.current = onTierUpgradeSound;

  const [activeBySlot, setActiveBySlot] = useState<Map<HeroSlotId, SquadCelebrationEvent>>(
    () => new Map()
  );

  useEffect(() => {
    const { events, nextBaseline } = detectSquadCelebrations(
      baselineRef.current,
      heroes,
      unlockedHeroes,
      () => seqRef.current++
    );
    baselineRef.current = nextBaseline;
    if (events.length === 0) return;

    if (events.some((ev) => ev.reason === 'tier_upgrade')) {
      soundCbRef.current?.();
    }

    setActiveBySlot((prev) => {
      const next = new Map(prev);
      for (const ev of events) next.set(ev.slotId, ev);
      return next;
    });

    for (const ev of events) {
      const oldTimer = timersRef.current.get(ev.slotId);
      if (oldTimer !== undefined) window.clearTimeout(oldTimer);
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(ev.slotId);
        setActiveBySlot((prev) => {
          const current = prev.get(ev.slotId);
          if (!current || current.burstKey !== ev.burstKey) return prev;
          const next = new Map(prev);
          next.delete(ev.slotId);
          return next;
        });
      }, CELEBRATION_DURATION_MS);
      timersRef.current.set(ev.slotId, timerId);
    }
  }, [heroes, unlockedHeroes]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers.values()) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  return activeBySlot;
}
