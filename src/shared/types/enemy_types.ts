import type { ArmorType, DamageType, SpriteFrameMeta } from './hero_types';

export type RegularEnemyKind =
  | 'goblin'
  | 'slime'
  | 'bird'
  | 'monkey_thrower'
  | 'white_bear'
  | 'mouse_pike';

export type BossKind = 'slime_boss' | 'ghost_blade';

export type EnemyKind = RegularEnemyKind | BossKind;

export type EnemyAnimState = 'move' | 'attack' | 'hurt' | 'death';

export interface EnemyStats {
  id: EnemyKind;
  displayName: string;
  armorType: ArmorType;
  damageType: DamageType;
  maxHp: number;
  speed: number;
  damage: number;
  attackInterval: number;
  radius: number;
  spriteScale: number;
  goldReward: number;
  hoverHeight?: number;
  hitboxOffsetY?: number;
  hitboxHeight?: number;
  weakSpotType?: 'head' | 'center' | 'front';
  weakSpotOffsetX?: number;
  weakSpotOffsetY?: number;
  weakSpotRadius?: number;
  attackRangeX?: number;
  throwReleaseFrame?: number;
  stoneSpeed?: number;
}

export interface EnemyAnimClip {
  fps: number;
  loop: boolean;
  releaseFrame?: number;
  frames: Array<string | SpriteFrameMeta>;
}

export interface TargetSnapshot {
  id: number;
  kind: EnemyKind;
  armorType: ArmorType;
  x: number;
  y: number;
  hoverHeight: number;
  hitboxOffsetY: number;
  hitboxHeight: number;
  weakSpotType: 'head' | 'center' | 'front';
  weakSpotOffsetX: number;
  weakSpotOffsetY: number;
  weakSpotRadius: number;
  radius: number;
  score: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dying: boolean;
  burning: boolean;
  slowed?: boolean;
  animState: EnemyAnimState;
  frameIndex: number;
  spriteScale: number;
  hitFlashTimer: number;
}
