import type {
  HeroClass,
  HeroSlotId,
  MonkBuffKind,
  PersonalPassiveId,
  PlayerActionState,
} from './hero_types';

export interface SpriteFrameMeta {
  file: string;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  sourceBox?: { x: number; y: number; w: number; h: number };
}

export interface AnimationClipMeta {
  fps: number;
  loop: boolean;
  releaseFrame?: number;
  muzzleOffset?: { x: number; y: number };
  frames: SpriteFrameMeta[];
}

export interface HeroSummary {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  x: number;
  y: number;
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
  damageBuffPercent?: number;
  damageBuffRemaining?: number;
  shieldBuffRemaining?: number;
  healBuffRemaining?: number;
  healBuffPerSec?: number;
  damageReductionPercent?: number;
  damageReductionRemaining?: number;
  invulnerableRemaining?: number;
  activeVisualBuff?: MonkBuffKind | null;
  personalPassives: Record<PersonalPassiveId, number>;
  skillLevels?: Record<string, number>;
  state: PlayerActionState;
  cooldowns: Record<string, number>;
  disabledSkills?: string[];
  allSkillsUnlocked?: boolean;
}
