import type { MonkBuffKind } from '../../../shared/types';

export interface MutableBuffTimerState {
  damageBuffPercent: number;
  damageBuffRemaining: number;
  timedShieldAmount: number;
  shieldBuffRemaining: number;
  healBuffPerSec: number;
  healBuffRemaining: number;
  healTickTimer: number;
  damageReductionPercent: number;
  damageReductionRemaining: number;
  invulnerableRemaining: number;
  buffVisualAge: number;
}

export function stepHeroBuffTimers(
  state: MutableBuffTimerState,
  dt: number,
  currentShield: number,
  hasActiveVisuals: boolean,
  removeBuffOrder: (kind: MonkBuffKind) => void
): { nextShield: number; healTickAmount: number; stateDirty: boolean } {
  let nextShield = currentShield;
  let healTickAmount = 0;
  let stateDirty = false;

  if (hasActiveVisuals) {
    state.buffVisualAge += dt;
  }

  if (state.damageBuffRemaining > 0) {
    state.damageBuffRemaining = Math.max(0, state.damageBuffRemaining - dt);
    if (state.damageBuffRemaining <= 0) {
      state.damageBuffPercent = 0;
      removeBuffOrder('monk_buff_damage');
      stateDirty = true;
    }
  }

  if (state.shieldBuffRemaining > 0) {
    if (nextShield <= 0) {
      state.timedShieldAmount = 0;
      state.shieldBuffRemaining = 0;
      removeBuffOrder('monk_shield_single');
      stateDirty = true;
    } else {
      state.shieldBuffRemaining = Math.max(0, state.shieldBuffRemaining - dt);
      if (state.shieldBuffRemaining <= 0) {
        nextShield = Math.max(0, nextShield - state.timedShieldAmount);
        state.timedShieldAmount = 0;
        removeBuffOrder('monk_shield_single');
        stateDirty = true;
      }
    }
  }

  if (state.healBuffRemaining > 0) {
    state.healBuffRemaining = Math.max(0, state.healBuffRemaining - dt);
    state.healTickTimer -= dt;
    while (state.healTickTimer <= 0.0001) {
      healTickAmount += state.healBuffPerSec;
      state.healTickTimer += 1.0;
      if (state.healBuffRemaining <= 0) break;
    }
    if (state.healBuffRemaining <= 0) {
      state.healBuffPerSec = 0;
      state.healTickTimer = 0;
      removeBuffOrder('monk_heal_all');
      stateDirty = true;
    }
  }

  if (state.damageReductionRemaining > 0) {
    state.damageReductionRemaining = Math.max(0, state.damageReductionRemaining - dt);
    if (state.damageReductionRemaining <= 0) {
      state.damageReductionPercent = 0;
      stateDirty = true;
    }
  }

  if (state.invulnerableRemaining > 0) {
    state.invulnerableRemaining = Math.max(0, state.invulnerableRemaining - dt);
    if (state.invulnerableRemaining <= 0) {
      stateDirty = true;
    }
  }

  return { nextShield, healTickAmount, stateDirty };
}
