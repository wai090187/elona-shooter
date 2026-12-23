import { createInitialHeroSkillLevels } from '../../../shared/progression';
import type {
  AnimationClipMeta,
  FacingDirection,
  HeroClass,
  HeroSlotId,
  PlayerActionState,
} from '../../../shared/types';
import { HeroBuffTracker } from './hero_buffs';
import type { HeroActorState } from './player_snapshot';

export type { HeroActorState };

export function createHeroActorState(opts: {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  usesAmmo?: boolean;
  spawnX: number;
  groundY: number;
  facing: FacingDirection;
  maxHp: number;
  expBase: number;
  spriteScale: number;
  cooldowns: Record<string, number>;
  aimOffsetX?: number;
  aimOffsetY?: number;
  ammo?: number;
  reloadTotal?: number;
  isFocusedHero?: boolean;
}): HeroActorState {
  const aimX = opts.spawnX + (opts.aimOffsetX ?? -420);
  const aimY = opts.groundY + (opts.aimOffsetY ?? -24);
  return {
    id: opts.id,
    heroClass: opts.heroClass,
    slotId: opts.slotId,
    usesAmmo: Boolean(opts.usesAmmo),
    x: opts.spawnX,
    y: opts.groundY,
    groundY: opts.groundY,
    spawnX: opts.spawnX,
    vy: 0,
    facing: opts.facing,
    state: 'idle',
    frameIndex: 0,
    frameTimer: 0,
    releaseFiredForClip: false,
    muzzleFlashTimer: 0,
    recoilOffsetX: 0,
    hitFlashTimer: 0,
    hp: opts.maxHp,
    maxHp: opts.maxHp,
    shield: 0,
    maxShield: opts.maxHp,
    level: 1,
    exp: 0,
    expToNextLevel: opts.expBase,
    expMultiplier: 1,
    ammo: opts.ammo ?? 0,
    maxAmmo: opts.ammo ?? 0,
    reloadRemaining: 0,
    reloadTotal: opts.reloadTotal ?? 0,
    reviveRemaining: 0,
    reviveTotal: 0,
    spriteScale: opts.spriteScale,
    autoFire: true,
    noCooldown: false,
    paused: false,
    isFocusedHero: Boolean(opts.isFocusedHero),
    lockedFrame: null,
    enemyTargets: [],
    bossTargets: [],
    activeTargets: [],
    personalPassives: { damage: 0, speed: 0, reloading: 0, ammo: 0 },
    manualAimX: aimX,
    manualAimY: aimY,
    aimX,
    aimY,
    pendingAimMode: 'manual',
    cooldowns: opts.cooldowns,
    skillLevels: createInitialHeroSkillLevels(opts.heroClass),
    disabledSkills: new Set<string>(),
    allSkillsUnlocked: false,
    buffs: new HeroBuffTracker(),
    teamFocusRank: 0,
  };
}

export function syncHeroSettingsMaxHp(s: HeroActorState, rawMaxHp: number, expBase: number): void {
  const nextMaxHp = Math.max(1, rawMaxHp);
  if (s.maxHp !== nextMaxHp) {
    const ratio = s.maxHp > 0 ? s.hp / s.maxHp : 1;
    s.maxHp = nextMaxHp;
    s.maxShield = nextMaxHp;
    s.hp = s.hp <= 0 ? 0 : Math.min(nextMaxHp, Math.max(1, Math.round(nextMaxHp * ratio)));
    s.shield = Math.min(s.shield, nextMaxHp);
  }
  if (s.level === 1 && s.exp === 0) s.expToNextLevel = expBase;
}

export function applyPreviewClipState(
  s: HeroActorState,
  clip: PlayerActionState,
  frameIndex: number | undefined,
  getClipMeta: (st: PlayerActionState) => AnimationClipMeta,
  enterState: (next: PlayerActionState, force?: boolean) => void,
  emitState: () => void
): void {
  if (clip === 'death') s.hp = 0;
  else if (s.hp <= 0) s.hp = s.maxHp;
  enterState(clip, true);
  if (typeof frameIndex === 'number') {
    const clipMeta = getClipMeta(clip);
    s.frameIndex = Math.max(0, Math.min(frameIndex, clipMeta.frames.length - 1));
    s.lockedFrame = s.frameIndex;
    emitState();
  } else {
    s.lockedFrame = null;
  }
}
