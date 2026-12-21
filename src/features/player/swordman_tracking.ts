import type { HeroActorState } from './shared/hero_actor_state';
import { clampMeleeX, clampMeleeY, findMeleeTargetInReach } from './shared/melee_movement';

export const SWORDMAN_MAX_ROW_DIFF = 42;

export function getSwordmanTriggerRange(meleeRange: number): number {
  return Math.max(28, Math.round(meleeRange * 0.72));
}

export function stepSwordmanWindupTracking(
  s: HeroActorState,
  pursuitTargetId: number | null,
  meleeRange: number,
  speed: number,
  dt: number
): void {
  if ((!s.autoFire && s.isFocusedHero) || s.y < s.groundY || s.hp <= 0) return;
  const maxTrackRange = meleeRange + 48;
  const target = findMeleeTargetInReach(s.x, s.groundY, maxTrackRange, s.activeTargets, pursuitTargetId, SWORDMAN_MAX_ROW_DIFF + 10);
  if (!target) return;
  const contactOffset = Math.max(20, Math.min(32, target.radius + 8));
  const dx = target.x - s.x;
  const dy = target.y - s.groundY;
  if (Math.abs(dx) > 4) s.facing = dx < 0 ? -1 : 1;
  if (Math.abs(dx) <= contactOffset && Math.abs(dy) <= 12) return;
  const goalX = clampMeleeX(target.x + (dx >= 0 ? -contactOffset : contactOffset));
  const goalY = clampMeleeY(target.y);
  const stepX = goalX - s.x;
  const stepY = goalY - s.groundY;
  const dist = Math.hypot(stepX, stepY);
  if (dist < 2) return;
  const maxStep = Math.min(dist, speed * 0.9 * dt);
  s.x = clampMeleeX(s.x + (stepX / dist) * maxStep);
  s.groundY = clampMeleeY(s.groundY + (stepY / dist) * maxStep);
  s.y = s.groundY;
}

export function orientSwordmanBeforeStrike(
  s: HeroActorState,
  pursuitTargetId: number | null,
  meleeRange: number
): void {
  if (!s.autoFire && s.isFocusedHero) return;
  const target = findMeleeTargetInReach(s.x, s.groundY, meleeRange + 24, s.activeTargets, pursuitTargetId, SWORDMAN_MAX_ROW_DIFF + 6);
  if (target && Math.abs(target.x - s.x) > 2) {
    s.facing = target.x < s.x ? -1 : 1;
  }
}
