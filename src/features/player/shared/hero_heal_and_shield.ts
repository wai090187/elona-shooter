import type { PlayerActionState } from '../../../shared/types';
import type { HeroBuffTracker } from './hero_buffs';

export interface HeroMutableVitals {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  reviveRemaining: number;
  reviveTotal: number;
  hitFlashTimer: number;
  state: PlayerActionState;
  buffs: HeroBuffTracker;
}

export function applyHeroHealFraction(v: HeroMutableVitals, fraction: number): boolean {
  if (v.hp <= 0 || fraction <= 0) return false;
  v.hp = Math.min(v.maxHp, v.hp + Math.max(1, Math.round(v.maxHp * fraction)));
  return true;
}

export function applyHeroShieldFraction(v: HeroMutableVitals, fraction: number): boolean {
  if (v.hp <= 0 || fraction <= 0) return false;
  const phaseAmount = Math.max(1, Math.round(v.maxHp * fraction));
  const timedShield = v.buffs.getTimedShieldAmount();
  const currentBaseShield = Math.max(0, v.shield - timedShield);
  if (currentBaseShield >= phaseAmount) return false;
  const nextShield = Math.min(v.maxShield, timedShield + phaseAmount);
  if (nextShield <= v.shield) return false;
  v.shield = nextShield;
  return true;
}

export function applyHeroFlatHeal(v: HeroMutableVitals, amount: number): number {
  if (v.hp <= 0 || amount <= 0) return 0;
  const before = v.hp;
  v.hp = Math.min(v.maxHp, v.hp + Math.round(amount));
  return v.hp - before;
}

export function applyHeroFlatShield(v: HeroMutableVitals, amount: number): number {
  if (v.hp <= 0 || amount <= 0) return 0;
  const before = v.shield;
  v.shield = Math.min(v.maxShield, v.shield + Math.round(amount));
  return v.shield - before;
}
