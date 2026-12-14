import type { MonkBuffKind } from '../../../shared/types';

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

export class HeroBuffTracker {
  private damageBuffPercent = 0;
  private damageBuffRemaining = 0;

  private timedShieldAmount = 0;
  private shieldBuffRemaining = 0;

  private healBuffPerSec = 0;
  private healBuffRemaining = 0;
  private healTickTimer = 0;

  private damageReductionPercent = 0;
  private damageReductionRemaining = 0;
  private invulnerableRemaining = 0;

  private buffOrder: MonkBuffKind[] = [];
  private buffVisualAge = 0;

  reset(): void {
    this.damageBuffPercent = 0;
    this.damageBuffRemaining = 0;
    this.timedShieldAmount = 0;
    this.shieldBuffRemaining = 0;
    this.healBuffPerSec = 0;
    this.healBuffRemaining = 0;
    this.healTickTimer = 0;
    this.damageReductionPercent = 0;
    this.damageReductionRemaining = 0;
    this.invulnerableRemaining = 0;
    this.buffOrder = [];
    this.buffVisualAge = 0;
  }

  private pushBuffOrder(kind: MonkBuffKind): void {
    const prevTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    this.buffOrder = [...this.buffOrder.filter((entry) => entry !== kind), kind];
    if (prevTop !== kind) {
      this.buffVisualAge = 0;
    }
  }

  private removeBuffOrder(kind: MonkBuffKind): void {
    const prevTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    this.buffOrder = this.buffOrder.filter((entry) => entry !== kind);
    const nextTop = this.buffOrder[this.buffOrder.length - 1] ?? null;
    if (prevTop !== nextTop) {
      this.buffVisualAge = 0;
    }
  }

  applyDamageBuff(percent: number, duration: number): void {
    if (percent <= 0 || duration <= 0) return;
    this.damageBuffPercent = Math.max(this.damageBuffPercent, percent);
    this.damageBuffRemaining = Math.max(this.damageBuffRemaining, duration);
    this.pushBuffOrder('monk_buff_damage');
  }

  applyTimedShield(
    amount: number,
    duration: number,
    currentShield: number,
    maxShield: number
  ): { nextShield: number; added: number } {
    if (amount <= 0 || duration <= 0) {
      return { nextShield: currentShield, added: 0 };
    }
    const bonus = Math.round(amount);
    const nextShield = Math.min(maxShield, currentShield + bonus);
    const added = Math.max(0, nextShield - currentShield);
    this.timedShieldAmount = Math.min(nextShield, this.timedShieldAmount + added);
    this.shieldBuffRemaining = Math.max(this.shieldBuffRemaining, duration);
    this.pushBuffOrder('monk_shield_single');
    return { nextShield, added };
  }

  absorbShieldDamage(absorbed: number, remainingShield: number): void {
    if (absorbed <= 0 || this.timedShieldAmount <= 0) return;
    this.timedShieldAmount = Math.max(0, this.timedShieldAmount - absorbed);
    if (this.timedShieldAmount <= 0 || remainingShield <= 0) {
      this.timedShieldAmount = 0;
      this.shieldBuffRemaining = 0;
      this.removeBuffOrder('monk_shield_single');
    }
  }

  applyHealOverTime(healPerSec: number, duration: number): void {
    if (healPerSec <= 0 || duration <= 0) return;
    this.healBuffPerSec = Math.max(this.healBuffPerSec, Math.round(healPerSec));
    const wasActive = this.healBuffRemaining > 0;
    this.healBuffRemaining = Math.max(this.healBuffRemaining, duration);
    if (!wasActive) {
      this.healTickTimer = 1.0;
    }
    this.pushBuffOrder('monk_heal_all');
  }

  applyDamageReduction(percent: number, duration: number): void {
    if (percent <= 0 || duration <= 0) return;
    this.damageReductionPercent = Math.max(this.damageReductionPercent, Math.min(90, percent));
    this.damageReductionRemaining = Math.max(this.damageReductionRemaining, duration);
  }

  applyInvulnerable(duration: number): void {
    if (duration <= 0) return;
    this.invulnerableRemaining = Math.max(this.invulnerableRemaining, duration);
  }

  update(
    dt: number,
    currentShield: number
  ): { nextShield: number; healTickAmount: number; stateDirty: boolean } {
    let nextShield = currentShield;
    let healTickAmount = 0;
    let stateDirty = false;

    if (this.buffOrder.length > 0) {
      this.buffVisualAge += dt;
    }

    if (this.damageBuffRemaining > 0) {
      this.damageBuffRemaining = Math.max(0, this.damageBuffRemaining - dt);
      if (this.damageBuffRemaining <= 0) {
        this.damageBuffPercent = 0;
        this.removeBuffOrder('monk_buff_damage');
        stateDirty = true;
      }
    }

    if (this.shieldBuffRemaining > 0) {
      if (nextShield <= 0) {
        this.timedShieldAmount = 0;
        this.shieldBuffRemaining = 0;
        this.removeBuffOrder('monk_shield_single');
        stateDirty = true;
      } else {
        this.shieldBuffRemaining = Math.max(0, this.shieldBuffRemaining - dt);
        if (this.shieldBuffRemaining <= 0) {
          nextShield = Math.max(0, nextShield - this.timedShieldAmount);
          this.timedShieldAmount = 0;
          this.removeBuffOrder('monk_shield_single');
          stateDirty = true;
        }
      }
    }

    if (this.healBuffRemaining > 0) {
      this.healBuffRemaining = Math.max(0, this.healBuffRemaining - dt);
      this.healTickTimer -= dt;
      while (this.healTickTimer <= 0.0001) {
        healTickAmount += this.healBuffPerSec;
        this.healTickTimer += 1.0;
        if (this.healBuffRemaining <= 0) break;
      }
      if (this.healBuffRemaining <= 0) {
        this.healBuffPerSec = 0;
        this.healTickTimer = 0;
        this.removeBuffOrder('monk_heal_all');
        stateDirty = true;
      }
    }

    if (this.damageReductionRemaining > 0) {
      this.damageReductionRemaining = Math.max(0, this.damageReductionRemaining - dt);
      if (this.damageReductionRemaining <= 0) {
        this.damageReductionPercent = 0;
        stateDirty = true;
      }
    }

    if (this.invulnerableRemaining > 0) {
      this.invulnerableRemaining = Math.max(0, this.invulnerableRemaining - dt);
      if (this.invulnerableRemaining <= 0) {
        stateDirty = true;
      }
    }

    return { nextShield, healTickAmount, stateDirty };
  }

  getFields(): HeroBuffFields {
    const activeVisualBuff =
      this.buffOrder.length > 0 ? this.buffOrder[this.buffOrder.length - 1] : null;
    return {
      damageBuffPercent: this.damageBuffRemaining > 0 ? this.damageBuffPercent : 0,
      damageBuffRemaining: this.damageBuffRemaining,
      shieldBuffRemaining: this.shieldBuffRemaining,
      healBuffRemaining: this.healBuffRemaining,
      healBuffPerSec: this.healBuffRemaining > 0 ? this.healBuffPerSec : 0,
      damageReductionPercent:
        this.damageReductionRemaining > 0 ? this.damageReductionPercent : 0,
      damageReductionRemaining: this.damageReductionRemaining,
      invulnerableRemaining: this.invulnerableRemaining,
      activeVisualBuff,
      buffVisualAge: this.buffVisualAge,
    };
  }
}
