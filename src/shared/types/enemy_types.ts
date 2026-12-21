import type { ArmorType, DamageType, SpriteFrameMeta } from './hero_types';

export type RegularEnemyKind =
  | 'mouse_pike'
  | 'goblin'
  | 'cat_shot'
  | 'bird'
  | 'monkey_thrower'
  | 'slime'
  | 'white_bear'
  | 'monkey_bomb'
  | 'dragon_baby'
  | 'bird_big';

export type BossKind = 'slime_boss' | 'ghost_blade';

export type EnemyKind = RegularEnemyKind | BossKind;

export function isBossKind(kind: EnemyKind): kind is BossKind {
  return kind === 'slime_boss' || kind === 'ghost_blade';
}

export type EnemyAnimState = 'move' | 'attack' | 'hurt' | 'death' | 'stealth';

export type EnemyProjectileKind = 'stone' | 'bomb' | 'pellet' | 'fireball';

export interface EnemyStats {
  id: EnemyKind;
  displayName: string;
  tier?: number;
  manualMaxHp?: boolean;
  armorType: ArmorType;
  damageType: DamageType;
  dodgeChancePercent?: number;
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
  projectileType?: EnemyProjectileKind;
  suicideBomb?: boolean;
  leapDistance?: number;
  stealthDuration?: number;
  stealthCooldown?: number;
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
  dodgeChancePercent?: number;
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
  frozen?: boolean;
  stunned?: boolean;
  stealthed?: boolean;
  animState: EnemyAnimState;
  frameIndex: number;
  spriteScale: number;
  hitFlashTimer: number;
}
