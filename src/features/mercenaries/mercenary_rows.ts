import type { MercenaryKind } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';

export type MercRow = 'front' | 'wall';

/** Two fixed mercenary rows: front row ahead of ground ranged heroes, wall row beside the castle wall. */
export const MERC_ROW_X: Record<MercRow, number> = {
  front: 824,
  wall: 992,
};

export const MERC_ROW_YS = [332, 376, 420, 464, 502] as const;

export function getMercSlotPosition(slotIndex: number, kind?: MercenaryKind): { x: number; y: number } {
  const row: MercRow = kind && runtimeConfig.mercenaries.units[kind].role === 'melee' ? 'front' : 'wall';
  const idx = Math.max(0, Math.min(MERC_ROW_YS.length - 1, slotIndex));
  return { x: MERC_ROW_X[row], y: MERC_ROW_YS[idx] };
}

export function snapMercToRowPosition(x: number, y: number): {
  row: MercRow;
  laneIndex: number;
  x: number;
  y: number;
} {
  const row: MercRow = Math.abs(x - MERC_ROW_X.front) <= Math.abs(x - MERC_ROW_X.wall) ? 'front' : 'wall';
  let laneIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < MERC_ROW_YS.length; i++) {
    const d = Math.abs(y - MERC_ROW_YS[i]);
    if (d < bestDist) {
      bestDist = d;
      laneIndex = i;
    }
  }
  return { row, laneIndex, x: MERC_ROW_X[row], y: MERC_ROW_YS[laneIndex] };
}

export function clampMercPosition(x: number, y: number): { x: number; y: number } {
  const snapped = snapMercToRowPosition(x, y);
  return { x: snapped.x, y: snapped.y };
}
