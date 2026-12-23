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
  | 'bird_big'
  | 'healer'
  | 'spear_light'
  | 'mini_swordman'
  | 'crossbow'
  | 'mace'
  | 'assassin'
  | 'mage_enemy'
  | 'strong_spear'
  | 'horseman'
  | 'cavalier';

export type BossKind = 'slime_boss' | 'ghost_blade' | 'king_boss';

export type EnemyKind = RegularEnemyKind | BossKind;

export function isBossKind(kind: EnemyKind): kind is BossKind {
  return kind === 'slime_boss' || kind === 'ghost_blade' || kind === 'king_boss';
}

export type EnemyAnimState = 'move' | 'attack' | 'hurt' | 'death' | 'stealth';

export type EnemyProjectileKind = 'stone' | 'bomb' | 'pellet' | 'fireball' | 'bolt' | 'crossbow_skill_bolt' | 'mage_frost_bolt' | 'mage_fireball';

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
  healInterval?: number;
  healAmount?: number;
  pierceHeroes?: number;
  meleeReflectPercent?: number;
  ignoresHeavyArmor?: boolean;
  skillEveryAttacks?: number;
  splashRadius?: number;
  stunDuration?: number;
  cloneCount?: number;
  cloneDelaySeconds?: number;
  fireDotDps?: number;
  fireDotDuration?: number;
  blockChancePercent?: number;
  speedBuffPercent?: number;
  speedBuffRadius?: number;
  speedBuffDuration?: number;
  speedBuffInterval?: number;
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
