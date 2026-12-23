import type { ArmorType, DamageType, ProjectileKind } from '../types';

export interface SkillAudioConfig {
  volumePercent: number;
  customAudioId?: string;
  customAudioName?: string;
  durationSec?: number;
  trimStartSec?: number;
  trimEndSec?: number;
}

export interface HeroSkillConfig {
  label: string;
  hotkey: string;
  enabled?: boolean;
  cooldown: number;
  projectileType: ProjectileKind;
  damageType?: DamageType;
  damagePercent: number;
  damage: number;
  maxTargets?: number;
  comboHits?: number;
  ammoCost?: number;
  pelletCount?: number;
  spreadRad?: number;
  dashDistance?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  grenadeCount?: number;
  fuseSeconds?: number;
  buffPercent?: number;
  buffDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  castTime?: number;
  chainCount?: number;
  freezeDuration?: number;
  stunDuration?: number;
  audio?: SkillAudioConfig;
}

export type HeroLevelPassiveKind =
  | 'crit_chance'
  | 'attack_range'
  | 'lifesteal'
  | 'damage_percent'
  | 'damage_reduction';

export type HeroPassiveApplyScope = 'normal' | 'all';

export interface HeroLevelPassiveConfig {
  kind: HeroLevelPassiveKind;
  perLevel: number;
  maxLevels: number;
  applyScope?: HeroPassiveApplyScope;
}

export interface HeroStatsConfig {
  id: string;
  displayName: string;
  armorType: ArmorType;
  damageType: DamageType;
  maxHp: number;
  baseDamage: number;
  critChancePercent: number;
  critDamagePercent: number;
  dodgeChancePercent?: number;
  expBase: number;
  expGrowthPercent: number;
  dropChancePercent?: number;
  moveSpeed?: number;
  meleeRange?: number;
  moveRangePercent?: number;
  jumpVelocity?: number;
  gravity?: number;
  facing: number;
  spriteScale: number;
  attackCooldown: number;
  normalRange?: number;
  magSize?: number;
  reloadTime?: number;
  usesAmmo?: boolean;
  stationaryPost?: boolean;
  levelPassive?: HeroLevelPassiveConfig;
  skills: Record<string, HeroSkillConfig>;
}

export interface ProjectileStatConfig {
  speed: number;
  damage: number;
  damageType?: DamageType;
  pierce: number;
  hitRadius: number;
  splashRadius?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  fuseSeconds?: number;
  lifetime: number;
  maxRange?: number;
  kind: 'linear' | 'sky_drop' | 'beam' | 'flame' | 'grenade' | 'crosshair' | 'chain' | 'ground_zone' | 'aoe_burst';
}
