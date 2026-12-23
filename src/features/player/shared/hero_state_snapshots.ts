import type { EventBus } from '../../../shared/event_bus';
import type {
  FacingDirection, HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, PlayerActionState,
} from '../../../shared/types';
import type { HeroBuffTracker } from './hero_buffs';
import type { PlayerSnapshot } from './player_snapshot';

export interface HeroSnapshotSource {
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
  autoFire: boolean;
  aimX: number;
  aimY: number;
  castRemaining?: number;
  castTotal?: number;
  normalRange?: number;
  buffs: HeroBuffTracker;
  personalPassives: Record<PersonalPassiveId, number>;
  skillLevels: Record<string, number>;
  cooldowns: Record<string, number>;
  disabledSkills: ReadonlySet<string>;
  allSkillsUnlocked?: boolean;
}

export function buildHeroSummary(src: HeroSnapshotSource, useGroundY = true): HeroSummary {
  const bf = src.buffs.getFields();
  return {
    id: src.id, heroClass: src.heroClass, slotId: src.slotId, x: src.x, y: useGroundY ? src.groundY : src.y,
    hp: src.hp, maxHp: src.maxHp, shield: src.shield, maxShield: src.maxShield,
    level: src.level, exp: src.exp, expToNextLevel: src.expToNextLevel,
    ammo: src.ammo, maxAmmo: src.maxAmmo, reloadRemaining: src.reloadRemaining, reloadTotal: src.reloadTotal,
    usesAmmo: src.usesAmmo, reviveRemaining: src.reviveRemaining, reviveTotal: src.reviveTotal,
    damageBuffPercent: bf.damageBuffPercent, damageBuffRemaining: bf.damageBuffRemaining,
    shieldBuffRemaining: bf.shieldBuffRemaining, healBuffRemaining: bf.healBuffRemaining,
    healBuffPerSec: bf.healBuffPerSec, activeVisualBuff: bf.activeVisualBuff,
    personalPassives: { ...src.personalPassives }, skillLevels: { ...src.skillLevels }, state: src.state,
    cooldowns: { ...src.cooldowns }, disabledSkills: Array.from(src.disabledSkills),
    allSkillsUnlocked: Boolean(src.allSkillsUnlocked),
  };
}

export function buildHeroSnapshot(src: HeroSnapshotSource): PlayerSnapshot {
  const bf = src.buffs.getFields();
  return {
    id: src.id, heroClass: src.heroClass, slotId: src.slotId, x: src.x, y: src.y, groundY: src.groundY,
    facing: src.facing, state: src.state, frameIndex: src.frameIndex,
    hp: src.hp, maxHp: src.maxHp, shield: src.shield, maxShield: src.maxShield,
    level: src.level, exp: src.exp, expToNextLevel: src.expToNextLevel,
    ammo: src.ammo, maxAmmo: src.maxAmmo, reloadRemaining: src.reloadRemaining, reloadTotal: src.reloadTotal,
    usesAmmo: src.usesAmmo, reviveRemaining: src.reviveRemaining, reviveTotal: src.reviveTotal,
    spriteScale: src.spriteScale, muzzleFlashTimer: src.muzzleFlashTimer,
    recoilOffsetX: src.recoilOffsetX, hitFlashTimer: src.hitFlashTimer,
    damageBuffPercent: bf.damageBuffPercent, damageBuffRemaining: bf.damageBuffRemaining,
    shieldBuffRemaining: bf.shieldBuffRemaining, healBuffRemaining: bf.healBuffRemaining,
    healBuffPerSec: bf.healBuffPerSec,
    damageReductionPercent: bf.damageReductionPercent || undefined,
    damageReductionRemaining: bf.damageReductionRemaining || undefined,
    invulnerableRemaining: bf.invulnerableRemaining || undefined,
    activeVisualBuff: bf.activeVisualBuff, buffVisualAge: bf.buffVisualAge,
    autoFire: src.autoFire, aimX: src.aimX, aimY: src.aimY,
    castRemaining: src.castRemaining, castTotal: src.castTotal, normalRange: src.normalRange,
  };
}

export function emitHeroStateChanged(
  bus: EventBus,
  src: HeroSnapshotSource,
  totalFrames: number,
  includeDrFields = false
): void {
  const bf = src.buffs.getFields();
  bus.emit('player:state_changed', {
    id: src.id, heroClass: src.heroClass, state: src.state, frameIndex: src.frameIndex, totalFrames,
    hp: src.hp, maxHp: src.maxHp, shield: src.shield, maxShield: src.maxShield,
    level: src.level, exp: src.exp, expToNextLevel: src.expToNextLevel,
    ammo: src.ammo, maxAmmo: src.maxAmmo, reloadRemaining: src.reloadRemaining,
    damageBuffPercent: bf.damageBuffPercent, damageBuffRemaining: bf.damageBuffRemaining,
    shieldBuffRemaining: bf.shieldBuffRemaining, healBuffRemaining: bf.healBuffRemaining,
    healBuffPerSec: bf.healBuffPerSec,
    ...(includeDrFields ? {
      damageReductionPercent: bf.damageReductionPercent,
      damageReductionRemaining: bf.damageReductionRemaining,
      invulnerableRemaining: bf.invulnerableRemaining,
    } : {}),
    cooldowns: { ...src.cooldowns },
    disabledSkills: Array.from(src.disabledSkills),
    skillLevels: { ...src.skillLevels },
    allSkillsUnlocked: Boolean(src.allSkillsUnlocked),
  });
}
