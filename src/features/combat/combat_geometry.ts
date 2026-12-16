import levelStats from '../levels/stats.json';
import type { TargetSnapshot } from '../../shared/types';
export { emitTargetProjectileHit, rollCritDamage } from './combat_hit_emitter';

export function isAirborneTarget(target: TargetSnapshot): boolean {
  return target.hoverHeight >= 60 || target.kind === 'bird' || target.kind === 'bird_big';
}

export function clampGroundY(y: number): number {
  return Math.max(levelStats.laneTopY, Math.min(levelStats.laneBottomY, y));
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function getTargetCapsule(target: TargetSnapshot): {
  topY: number;
  bottomY: number;
  centerY: number;
} {
  const bottomY = target.y - target.hoverHeight - target.hitboxOffsetY;
  const topY = bottomY - target.hitboxHeight;
  return { topY, bottomY, centerY: (topY + bottomY) * 0.5 };
}

export function segmentToVerticalSegmentDistance(
  tx: number,
  yMin: number,
  yMax: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const minEndpointDist = Math.min(
    pointToSegmentDistance(tx, yMin, ax, ay, bx, by),
    pointToSegmentDistance(tx, yMax, ax, ay, bx, by)
  );
  const dx = bx - ax;
  if (Math.abs(dx) < 1e-6) {
    const segMinY = Math.min(ay, by);
    const segMaxY = Math.max(ay, by);
    if (segMaxY >= yMin && segMinY <= yMax) {
      return Math.min(minEndpointDist, Math.abs(ax - tx));
    }
    return minEndpointDist;
  }
  const tX = Math.max(0, Math.min(1, (tx - ax) / dx));
  const yAtTx = ay + tX * (by - ay);
  if (yAtTx >= yMin && yAtTx <= yMax) {
    return Math.min(minEndpointDist, Math.abs(ax + tX * dx - tx));
  }
  return minEndpointDist;
}
