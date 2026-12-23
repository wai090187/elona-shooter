import type {
  DamageType,
  FacingDirection,
  GameSpeedMultiplier,
  HeroClass,
  HeroSlotId,
  PlayerActionState,
  ProjectileKind,
} from './hero_types';

export interface PlayerAndInputEvents {
  'input:move': { axis: -1 | 0 | 1; axisY?: -1 | 0 | 1 };
  'input:jump': Record<string, never>;
  'input:aim': { x: number; y: number };
  'input:action': { action: PlayerActionState; heroId?: string };
  'input:revive': Record<string, never>;
  'input:toggle_auto_fire': { enabled: boolean };
  'input:toggle_no_cooldown': { enabled: boolean };
  'input:toggle_pause': { paused: boolean };
  'input:set_speed': { speed: GameSpeedMultiplier };
  'input:select_preview_clip': { clip: PlayerActionState; frameIndex?: number };

  'player:state_changed': {
    id: string;
    heroClass: HeroClass;
    state: PlayerActionState;
    frameIndex: number;
    totalFrames: number;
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
    damageBuffPercent?: number;
    damageBuffRemaining?: number;
    shieldBuffRemaining?: number;
    healBuffRemaining?: number;
    healBuffPerSec?: number;
    damageReductionPercent?: number;
    damageReductionRemaining?: number;
    invulnerableRemaining?: number;
    cooldowns: Record<string, number>;
    disabledSkills?: string[];
    skillLevels?: Record<string, number>;
    allSkillsUnlocked?: boolean;
  };
  'player:leveled_up': {
    id: string;
    level: number;
    previousLevel?: number;
    exp: number;
    expToNextLevel: number;
    x?: number;
    y?: number;
  };
  'player:bow_draw': { action: PlayerActionState };
  'player:projectile_spawned': {
    attackerId: string;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    angle: number;
    aimX: number;
    aimY: number;
    damage: number;
    damageType?: DamageType;
    groundY: number;
    critChancePercent?: number;
    critDamagePercent?: number;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    chainCount?: number;
    fuseSeconds?: number;
    useLinearBullet?: boolean;
    maxRange?: number;
  };
  'player:died': { heroId?: string };
  'player:revived': { heroId?: string };
  'player:reloading': { heroId: string; duration: number };
  'player:melee_attack': {
    attackerId: string;
    kind: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    radius: number;
    comboStep?: 1 | 2 | 3;
    suppressAudio?: boolean;
  };
  'player:paladin_audio': {
    sound: 'pala_holy_jump_takeoff' | 'pala_holy_jump_land';
  };
  'monk:support_cast': {
    casterId: string;
    skill: 'monk_heal_single' | 'monk_shield_single' | 'monk_buff_damage' | 'monk_heal_all' | 'monk_revive';
    targets: Array<{ heroId: string; x: number; y: number; label: string; amount?: number }>;
  };
  'monk:heal_tick': {
    heroId: string;
    x: number;
    y: number;
    amount: number;
  };
  'hero:damaged': {
    heroId: string;
    heroClass: HeroClass;
    slotId: HeroSlotId;
    damageType: DamageType;
    rawDamage: number;
    mitigatedDamage: number;
    shieldAbsorbed: number;
    hpDamage: number;
  };
}
