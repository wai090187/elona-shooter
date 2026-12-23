import type {
  FacingDirection,
  HeroClass,
  HeroSlotId,
  MonkBuffKind,
  PersonalPassiveId,
  PlayerActionState,
  TargetSnapshot,
} from '../../../shared/types';
import type { HeroBuffTracker } from './hero_buffs';

export interface PlayerSnapshot {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  x: number;
  y: number;
  groundY: number;
  facing: FacingDirection;
  state: PlayerActionState;
  frameIndex: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  reloadTotal: number;
  usesAmmo: boolean;
  reviveRemaining: number;
  reviveTotal: number;
  spriteScale: number;
  muzzleFlashTimer: number;
  recoilOffsetX: number;
  hitFlashTimer: number;
  damageBuffPercent?: number;
  damageBuffRemaining?: number;
  shieldBuffRemaining?: number;
  healBuffRemaining?: number;
  healBuffPerSec?: number;
  damageReductionPercent?: number;
  damageReductionRemaining?: number;
  invulnerableRemaining?: number;
  activeVisualBuff?: MonkBuffKind | null;
  buffVisualAge?: number;
  autoFire: boolean;
  aimX: number;
  aimY: number;
  castRemaining?: number;
  castTotal?: number;
  normalRange?: number;
}

export interface HeroActorState {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  usesAmmo: boolean;
  x: number;
  y: number;
  groundY: number;
  spawnX: number;
  vy: number;
  facing: FacingDirection;
  state: PlayerActionState;
  frameIndex: number;
  frameTimer: number;
  releaseFiredForClip: boolean;
  muzzleFlashTimer: number;
  recoilOffsetX: number;
  hitFlashTimer: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  expMultiplier: number;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  reloadTotal: number;
  reviveRemaining: number;
  reviveTotal: number;
  spriteScale: number;
  autoFire: boolean;
  noCooldown: boolean;
  paused: boolean;
  isFocusedHero: boolean;
  lockedFrame: number | null;
  enemyTargets: TargetSnapshot[];
  bossTargets: TargetSnapshot[];
  activeTargets: TargetSnapshot[];
  personalPassives: Record<PersonalPassiveId, number>;
  manualAimX: number;
  manualAimY: number;
  pendingAimMode: 'manual' | 'auto';
  cooldowns: Record<string, number>;
  skillLevels: Record<string, number>;
  disabledSkills: Set<string>;
  allSkillsUnlocked?: boolean;
  buffs: HeroBuffTracker;
  aimX: number;
  aimY: number;
  castRemaining?: number;
  castTotal?: number;
  lifestealPool?: number;
  teamFocusRank?: number;
  normalRange?: number;
}

