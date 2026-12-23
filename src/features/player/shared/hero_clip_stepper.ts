import { getSkillLevelMultiplier } from '../../../shared/progression';
import { runtimeConfig, type HeroSkillConfig } from '../../../shared/runtime_config';
import type { AnimationClipMeta, HeroSlotId, PlayerActionState, TargetSnapshot } from '../../../shared/types';
import { isAirborneEnemy } from './hero_target_utils';
import type { HeroBuffTracker } from './hero_buffs';

export function isAirborneTarget(target: TargetSnapshot): boolean {
  return target.hoverHeight >= 60 || target.kind === 'bird' || target.kind === 'bird_big';
}

export function tickHeroCooldowns(cooldowns: Record<string, number>, dt: number, speedMult = 1): void {
  for (const key of Object.keys(cooldowns)) {
    if (cooldowns[key] > 0) cooldowns[key] = Math.max(0, cooldowns[key] - dt * speedMult);
  }
}

export function computeScaledSkillDamage(
  heroBaseDamage: number,
  skillConfig: HeroSkillConfig,
  personalDamageRank: number,
  buffs: HeroBuffTracker,
  skillLevel = 1,
  extraDamagePercent = 0
): number {
  const baseDamage =
    typeof skillConfig.damagePercent === 'number'
      ? (heroBaseDamage * skillConfig.damagePercent) / 100
      : skillConfig.damage;
  const dmgStep = (runtimeConfig.passives.personal.damage.stepPercent ?? 5) / 100;
  const damageMult = 1 + dmgStep * personalDamageRank;
  const bf = buffs.getFields();
  const buffMult = bf.damageBuffRemaining > 0 ? 1 + bf.damageBuffPercent / 100 : 1;
  const skillMult = getSkillLevelMultiplier(skillLevel);
  const passiveMult = 1 + Math.max(0, extraDamagePercent) / 100;
  return Math.max(1, Math.round(baseDamage * damageMult * buffMult * skillMult * passiveMult));
}

export function selectRangedAutoTarget(params: {
  x: number;
  y: number;
  slotId: HeroSlotId;
  activeTargets: readonly TargetSnapshot[];
  maxRange?: number;
  groundOnly?: boolean;
}): TargetSnapshot | null {
  const { x, y, slotId, activeTargets, maxRange, groundOnly = false } = params;
  const originY = y - 30;
  const aliveInRange = activeTargets.filter((t) => {
    if (!t.alive || t.stealthed) return false;
    if (groundOnly && isAirborneEnemy(t)) return false;
    if (typeof maxRange === 'number') {
      const targetCenterY = t.y - t.hoverHeight - t.hitboxOffsetY - t.hitboxHeight * 0.5;
      if (Math.hypot(t.x - x, targetCenterY - originY) > maxRange) return false;
    }
    return true;
  });
  if (aliveInRange.length === 0) return null;

  if (!groundOnly && slotId === 'tower') {
    const flying = aliveInRange.filter((t) => isAirborneEnemy(t)).sort((a, b) => b.x - a.x);
    if (flying.length > 0) return flying[0];
  }
  aliveInRange.sort((a, b) => b.x - a.x);
  return aliveInRange[0];
}

export function advanceClipFrames(params: {
  clip: AnimationClipMeta;
  dt: number;
  state: PlayerActionState;
  frameIndex: number;
  frameTimer: number;
  releaseFiredForClip: boolean;
  speedMult: number;
  onRelease: (clip: AnimationClipMeta) => void;
  onFinishNonLoop: () => void;
}): { frameIndex: number; frameTimer: number; releaseFiredForClip: boolean; changed: boolean; finished: boolean } {
  let { frameIndex, frameTimer, releaseFiredForClip } = params;
  const { clip, dt, state, speedMult, onRelease, onFinishNonLoop } = params;
  const frameDuration = 1 / Math.max(1, clip.fps * speedMult);
  frameTimer += dt;
  let changed = false;

  if (!releaseFiredForClip && typeof clip.releaseFrame === 'number' && frameIndex >= clip.releaseFrame) {
    releaseFiredForClip = true;
    onRelease(clip);
  }

  while (frameTimer >= frameDuration) {
    frameTimer -= frameDuration;
    if (frameIndex + 1 < clip.frames.length) {
      frameIndex++;
      if (!releaseFiredForClip && typeof clip.releaseFrame === 'number' && frameIndex >= clip.releaseFrame) {
        releaseFiredForClip = true;
        onRelease(clip);
      }
      changed = true;
    } else if (clip.loop) {
      frameIndex = 0;
      changed = true;
    } else if (state === 'death') {
      frameIndex = clip.frames.length - 1;
      return { frameIndex, frameTimer, releaseFiredForClip, changed, finished: false };
    } else {
      onFinishNonLoop();
      return { frameIndex: 0, frameTimer: 0, releaseFiredForClip: false, changed: false, finished: true };
    }
  }
  return { frameIndex, frameTimer, releaseFiredForClip, changed, finished: false };
}
