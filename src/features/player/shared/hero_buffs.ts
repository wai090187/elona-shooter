import type { MonkBuffKind } from '../../../shared/types';
import { stepHeroBuffTimers, type MutableBuffTimerState } from './hero_buff_timers';

export interface HeroBuffFields {
  damageBuffPercent: number;
  damageBuffRemaining: number;
  shieldBuffRemaining: number;
  healBuffRemaining: number;
  healBuffPerSec: number;
  damageReductionPercent: number;
  damageReductionRemaining: number;
  invulnerableRemaining: number;
  activeVisualBuff: MonkBuffKind | null;
  buffVisualAge: number;
}

const createEmptyBuffTimers = (): MutableBuffTimerState => ({
  damageBuffPercent: 0,
  damageBuffRemaining: 0,
  timedShieldAmount: 0,
  shieldBuffRemaining: 0,
  healBuffPerSec: 0,
  healBuffRemaining: 0,
  healTickTimer: 0,
  damageReductionPercent: 0,
  damageReductionRemaining: 0,
  invulnerableRemaining: 0,
  buffVisualAge: 0,
});

export class HeroBuffTracker {
  private timers: MutableBuffTimerState = createEmptyBuffTimers();
  private buffOrder: MonkBuffKind[] = [];

  reset(): void {
    this.timers = createEmptyBuffTimers();
    this.buffOrder = [];
  }

  private pushBuffOrder(kind: MonkBuffKind): void {
    const prevTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    this.buffOrder = [...this.buffOrder.filter((entry) => entry !== kind), kind];
    if (prevTop !== kind) this.timers.buffVisualAge = 0;
  }

  private removeBuffOrder = (kind: MonkBuffKind): void => {
    const prevTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    this.buffOrder = this.buffOrder.filter((entry) => entry !== kind);
    const nextTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    if (prevTop !== nextTop) this.timers.buffVisualAge = 0;
  };

  applyDamageBuff(percent: number, duration: number): void {
    if (percent <= 0 || duration <= 0) return;
    this.timers.damageBuffPercent = Math.max(this.timers.damageBuffPercent, percent);
    this.timers.damageBuffRemaining = Math.max(this.timers.damageBuffRemaining, duration);
    this.pushBuffOrder('monk_buff_damage');
  }

  applyTimedShield(amount: number, duration: number, currentShield: number, maxShield: number): { nextShield: number; added: number } {
    if (amount <= 0 || duration <= 0) return { nextShield: currentShield, added: 0 };
    const nextShield = Math.min(maxShield, currentShield + Math.round(amount));
    const added = Math.max(0, nextShield - currentShield);
    this.timers.timedShieldAmount = Math.min(nextShield, this.timers.timedShieldAmount + added);
    this.timers.shieldBuffRemaining = Math.max(this.timers.shieldBuffRemaining, duration);
    this.pushBuffOrder('monk_shield_single');
    return { nextShield, added };
  }

  absorbShieldDamage(absorbed: number, remainingShield: number): void {
    if (absorbed <= 0 || this.timers.timedShieldAmount <= 0) return;
    this.timers.timedShieldAmount = Math.max(0, this.timers.timedShieldAmount - absorbed);
    if (this.timers.timedShieldAmount <= 0 || remainingShield <= 0) {
      this.timers.timedShieldAmount = 0;
      this.timers.shieldBuffRemaining = 0;
      this.removeBuffOrder('monk_shield_single');
    }
  }

  applyHealOverTime(healPerSec: number, duration: number): void {
    if (healPerSec <= 0 || duration <= 0) return;
    this.timers.healBuffPerSec = Math.max(this.timers.healBuffPerSec, Math.round(healPerSec));
    const wasActive = this.timers.healBuffRemaining > 0;
    this.timers.healBuffRemaining = Math.max(this.timers.healBuffRemaining, duration);
    if (!wasActive) this.timers.healTickTimer = 1.0;
    this.pushBuffOrder('monk_heal_all');
  }

  applyDamageReduction(percent: number, duration: number): void {
    if (percent <= 0 || duration <= 0) return;
    this.timers.damageReductionPercent = Math.max(this.timers.damageReductionPercent, Math.min(90, percent));
    this.timers.damageReductionRemaining = Math.max(this.timers.damageReductionRemaining, duration);
  }

  applyInvulnerable(duration: number): void {
    if (duration <= 0) return;
    this.timers.invulnerableRemaining = Math.max(this.timers.invulnerableRemaining, duration);
  }

  getTimedShieldAmount(): number {
    return this.timers.timedShieldAmount;
  }

  update(dt: number, currentShield: number): { nextShield: number; healTickAmount: number; stateDirty: boolean } {
    return stepHeroBuffTimers(this.timers, dt, currentShield, this.buffOrder.length > 0, this.removeBuffOrder);
  }

  getFields(): HeroBuffFields {
    const t = this.timers;
    return {
      damageBuffPercent: t.damageBuffRemaining > 0 ? t.damageBuffPercent : 0,
      damageBuffRemaining: t.damageBuffRemaining,
      shieldBuffRemaining: t.shieldBuffRemaining,
      healBuffRemaining: t.healBuffRemaining,
      healBuffPerSec: t.healBuffRemaining > 0 ? t.healBuffPerSec : 0,
      damageReductionPercent: t.damageReductionRemaining > 0 ? t.damageReductionPercent : 0,
      damageReductionRemaining: t.damageReductionRemaining,
      invulnerableRemaining: t.invulnerableRemaining,
      activeVisualBuff: this.buffOrder.length > 0 ? this.buffOrder[this.buffOrder.length - 1] : null,
      buffVisualAge: t.buffVisualAge,
    };
  }
}
