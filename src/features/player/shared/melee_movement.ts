import squadStats from '../../squad/stats.json';
import { runtimeConfig } from '../../../shared/runtime_config';
import type { FacingDirection, PlayerActionState, TargetSnapshot } from '../../../shared/types';

export function getMeleeMinX(heroClass?: 'swordman' | 'paladin'): number {
  const b = heroClass === 'paladin' ? squadStats.paladinBounds : squadStats.swordmanBounds;
  const pct = heroClass ? runtimeConfig[heroClass].moveRangePercent : undefined;
  if (heroClass === 'swordman' && pct === 67) return b.minX;
  if (heroClass === 'paladin' && pct === 75) return b.minX;
  if (typeof pct === 'number' && Number.isFinite(pct)) {
    return Math.max(0, Math.min(b.maxX - 40, Math.round(1120 * (1 - Math.max(20, Math.min(100, pct)) / 100))));
  }
  return b.minX;
}

export function clampMeleeX(x: number, minX?: number): number {
  const b = squadStats.swordmanBounds;
  const lo = minX ?? getMeleeMinX('swordman');
  return Math.max(lo, Math.min(b.maxX, x));
}

export function clampMeleeY(y: number): number {
  const b = squadStats.swordmanBounds;
  return Math.max(b.minY, Math.min(b.maxY, y));
}

export function findMeleeTargetInReach(
  x: number, groundY: number, meleeRange: number, activeTargets: readonly TargetSnapshot[], pursuitTargetId: number | null, maxVerticalDiff = 22
): TargetSnapshot | null {
  const candidates = activeTargets.filter((t) => t.alive && !t.stealthed && t.hoverHeight <= 42 && Math.abs(t.x - x) <= meleeRange + t.radius * 0.3 && Math.abs(t.y - groundY) <= maxVerticalDiff);
  if (candidates.length === 0) return null;
  if (pursuitTargetId !== null) {
    const pinned = candidates.find((c) => c.id === pursuitTargetId);
    if (pinned) return pinned;
  }
  candidates.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  return candidates[0];
}

export function selectMeleePursuitTarget(
  x: number, groundY: number, activeTargets: readonly TargetSnapshot[], pursuitTargetId: number | null, minTargetX?: number
): { target: TargetSnapshot | null; nextPursuitId: number | null } {
  const ground = activeTargets.filter((t) => t.alive && !t.stealthed && t.hoverHeight <= 42 && (minTargetX === undefined || t.x >= minTargetX));
  if (ground.length === 0) return { target: null, nextPursuitId: null };
  if (pursuitTargetId !== null) {
    const existing = ground.find((t) => t.id === pursuitTargetId);
    if (existing) return { target: existing, nextPursuitId: pursuitTargetId };
  }
  ground.sort((a, b) => Math.hypot(a.x - x, (a.y - groundY) * 1.4) - Math.hypot(b.x - x, (b.y - groundY) * 1.4));
  const best = ground[0];
  return { target: best, nextPursuitId: best.id };
}

export interface MeleeLocomotionState {
  x: number; y: number; groundY: number; vy: number; facing: FacingDirection; state: PlayerActionState;
  moveAxisX: -1 | 0 | 1; moveAxisY: -1 | 0 | 1; manualMoveTarget: { x: number; y: number } | null; pursuitTargetId: number | null;
}

export function stepMeleeLocomotion(params: {
  m: MeleeLocomotionState; dt: number; speed: number; meleeRange: number; autoFire: boolean; isFocusedHero: boolean;
  isAttacking: boolean; activeTargets: readonly TargetSnapshot[]; maxVerticalDiff?: number; minTargetX?: number; minX?: number;
}): { isMoving: boolean } {
  const { m, dt, speed, meleeRange, autoFire, isFocusedHero, isAttacking, activeTargets, maxVerticalDiff = 22, minTargetX, minX } = params;
  const boundX = minX ?? getMeleeMinX('swordman');
  let isMoving = false;
  if (m.moveAxisX !== 0 || m.moveAxisY !== 0) {
    const len = Math.hypot(m.moveAxisX, m.moveAxisY);
    if (!isAttacking) {
      m.x = clampMeleeX(m.x + (m.moveAxisX / len) * speed * dt, boundX);
      const nextGroundY = clampMeleeY(m.groundY + (m.moveAxisY / len) * speed * 0.78 * dt);
      const jumpOffset = m.groundY - m.y;
      m.groundY = nextGroundY; m.y = nextGroundY - jumpOffset;
      if (m.moveAxisX !== 0) m.facing = m.moveAxisX > 0 ? 1 : -1;
      isMoving = true;
    }
    return { isMoving };
  }
  if (m.manualMoveTarget) {
    const dx = m.manualMoveTarget.x - m.x; const dy = m.manualMoveTarget.y - m.groundY; const dist = Math.hypot(dx, dy);
    if (dist <= 6) {
      m.x = clampMeleeX(m.manualMoveTarget.x, boundX); const jumpOffset = m.groundY - m.y;
      m.groundY = m.manualMoveTarget.y; m.y = m.groundY - jumpOffset; m.manualMoveTarget = null;
    } else if (!isAttacking) {
      const step = Math.min(dist, speed * dt);
      m.x = clampMeleeX(m.x + (dx / dist) * step, boundX);
      const nextGroundY = clampMeleeY(m.groundY + (dy / dist) * step);
      const jumpOffset = m.groundY - m.y;
      m.groundY = nextGroundY; m.y = nextGroundY - jumpOffset;
      if (Math.abs(dx) > 4) m.facing = dx > 0 ? 1 : -1;
      isMoving = true;
    }
    return { isMoving };
  }
  if ((autoFire || !isFocusedHero) && !isAttacking && m.vy === 0) {
    const closeEnemy = findMeleeTargetInReach(m.x, m.groundY, meleeRange, activeTargets, m.pursuitTargetId, maxVerticalDiff);
    if (closeEnemy) {
      m.pursuitTargetId = closeEnemy.id;
      if (Math.abs(closeEnemy.x - m.x) > 6) m.facing = closeEnemy.x <= m.x ? -1 : 1;
      return { isMoving: false };
    }
    const { target, nextPursuitId } = selectMeleePursuitTarget(m.x, m.groundY, activeTargets, m.pursuitTargetId, minTargetX);
    m.pursuitTargetId = nextPursuitId;
    if (target) {
      const contactOffset = Math.max(22, Math.min(34, target.radius + 10));
      const goalX = clampMeleeX(target.x + (m.x < target.x - 18 ? -contactOffset : contactOffset), boundX);
      const goalY = clampMeleeY(target.y);
      const dx = goalX - m.x; const dy = goalY - m.groundY; const dist = Math.hypot(dx, dy);
      if (dist > (m.state === 'move' ? 4 : 10)) {
        const step = Math.min(dist, speed * dt);
        m.x = clampMeleeX(m.x + (dx / dist) * step, boundX);
        m.groundY = clampMeleeY(m.groundY + (dy / dist) * step);
        m.y = m.groundY;
        if (Math.abs(target.x - m.x) > 10) m.facing = target.x <= m.x ? -1 : 1;
        isMoving = true;
      } else if (Math.abs(target.x - m.x) > 6) m.facing = target.x <= m.x ? -1 : 1;
    }
  }
  return { isMoving };
}
