import squadStats from './stats.json';
import type { HeroSlotId } from '../../shared/types';
import { GROUND_SLOT_IDS, LANE_SLOT_IDS, isMeleeHeroClass, type HeroController } from './squad_slots';

export function nearestGroundRowIndex(y: number): number {
  const rowYs = GROUND_SLOT_IDS.map(
    (id) => (squadStats.slots as Record<HeroSlotId, { y: number }>)[id].y
  );
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < rowYs.length; i++) {
    const dist = Math.abs(y - rowYs[i]);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findGroundLaneDefender(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  laneY: number
): HeroController | null {
  const rowIndex = nearestGroundRowIndex(laneY);
  const canonicalSlot = GROUND_SLOT_IDS[rowIndex];
  const candidates: Array<{ hero: HeroController; x: number; dy: number; isCanonical: boolean }> =
    [];

  for (const slotId of LANE_SLOT_IDS) {
    const hero = heroes.get(slotId);
    if (!hero || !hero.isAlive()) continue;
    const snap = hero.getSnapshot();
    const maxRangeY = isMeleeHeroClass(hero.heroClass) ? 46 : 38;
    const dy = Math.abs(snap.groundY - laneY);
    if (dy <= maxRangeY || nearestGroundRowIndex(snap.groundY) === rowIndex) {
      candidates.push({ hero, x: snap.x, dy, isCanonical: slotId === canonicalSlot });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (Math.abs(a.x - b.x) > 12) return a.x - b.x;
    if (Math.abs(a.dy - b.dy) > 4) return a.dy - b.dy;
    if (a.isCanonical !== b.isCanonical) return a.isCanonical ? -1 : 1;
    return 0;
  });
  return candidates[0].hero;
}
