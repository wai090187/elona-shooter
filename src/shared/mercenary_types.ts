import type { DamageType, SpriteFrameMeta } from './types/hero_types';

export type MercenaryKind = 'militia' | 'lancer' | 'shield' | 'archer' | 'dark_mage';

export type MercenaryAnimState = 'idle' | 'attack' | 'hurt' | 'death';

export interface MercenaryAnimClip {
  fps: number;
  loop: boolean;
  releaseFrame?: number;
  frames: SpriteFrameMeta[];
}

export interface MercenaryBaseStats {
  kind: MercenaryKind;
  displayName: string;
  role: 'melee' | 'ranged';
  passiveLabel: string;
  hireCostCopper: number;
  dailySalaryCopper: number;
  maxHp: number;
  damage: number;
  damageType: DamageType;
  attackCooldown: number;
  range: number;
  critChancePercent: number;
  critDamagePercent: number;
  dodgeChancePercent: number;
  spriteScale: number;
  projectileCount?: number;
  pierceCount?: number;
  splashRadius?: number;
  stunDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  revivesOnNextMap?: boolean;
  expBase: number;
  expGrowthPercent: number;
  levelUpStatCount: number;
  levelUpMinPercent: number;
  levelUpMaxPercent: number;
  rebuyCostPerLevelPercent: number;
}

export interface MercenaryConfig {
  baseMaxHired: number;
  baseShopSlots: number;
  baseRollMinPercent: number;
  baseRollMaxPercent: number;
  maxRevives: number;
  reviveSeconds: number;
  shopLevelSpread: number;
  units: Record<MercenaryKind, MercenaryBaseStats>;
}

export type MercenaryRollKey =
  | 'maxHp'
  | 'damage'
  | 'attackCooldown'
  | 'critChancePercent'
  | 'critDamagePercent';

export interface MercenaryStatRoll {
  key: MercenaryRollKey;
  label: string;
  baseValue: number;
  deltaPercent: number;
  finalValue: number;
  lowerIsBetter?: boolean;
  unit?: string;
}

export interface MercenaryOffer {
  id: string;
  kind: MercenaryKind;
  name: string;
  level: number;
  hireCostCopper: number;
  dailySalaryCopper: number;
  purchased: boolean;
  stats: MercenaryStatRoll[];
  maxHp: number;
  damage: number;
  attackCooldown: number;
  critChancePercent: number;
  critDamagePercent: number;
}

export interface HiredMercenarySnapshot {
  id: string;
  kind: MercenaryKind;
  name: string;
  level: number;
  exp: number;
  expToNextLevel: number;
  rebuyCostCopper: number;
  slotIndex: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  damageType: DamageType;
  attackCooldown: number;
  range: number;
  critChancePercent: number;
  critDamagePercent: number;
  dodgeChancePercent: number;
  dailySalaryCopper: number;
  alive: boolean;
  animState: MercenaryAnimState;
  frameIndex: number;
  revivesLeft: number;
  reviveTimer: number;
  revivesOnNextMap: boolean;
  rolls: MercenaryStatRoll[];
}

export interface MercenaryStateSnapshot {
  maxHired: number;
  shopSlotCount: number;
  rollMinPercent: number;
  rollMaxPercent: number;
  statBonusPercent: number;
  totalDailySalary: number;
  offers: MercenaryOffer[];
  hired: HiredMercenarySnapshot[];
}
