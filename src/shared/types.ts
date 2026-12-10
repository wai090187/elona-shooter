export type FacingDirection = -1 | 1;

export type HeroClass = 'archer' | 'gunner';

export type HeroSlotId = 'tower' | 'ground_0' | 'ground_1' | 'ground_2' | 'ground_3';

export type TeamPassiveId = 'cook' | 'insurance' | 'rich' | 'heal' | 'shield';

export type PersonalPassiveId = 'damage' | 'speed' | 'reloading' | 'ammo';

export type PlayerActionState =
  | 'idle'
  | 'move'
  | 'jump'
  | 'quick_shot'
  | 'shoot'
  | 'hurt'
  | 'death'
  | 'skill_ice_pierce'
  | 'skill_ice_rain'
  | 'skill_fire_phoenix'
  | 'skill_wind_volley'
  | 'skill_light_beam'
  | 'gun_pierce_recoil'
  | 'gun_bazooka'
  | 'gun_shotgun'
  | 'gun_flamethrower'
  | 'gun_grenade_trio'
  | 'reload';

export type ProjectileKind =
  | 'arrow'
  | 'ice_pierce'
  | 'ice_rain'
  | 'fire_phoenix'
  | 'wind_volley'
  | 'light_beam'
  | 'bullet'
  | 'gun_pierce_small'
  | 'bazooka_rocket'
  | 'shotgun_pellet'
  | 'flamethrower_flame'
  | 'grenade';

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

export interface EnemyStats {
  id: EnemyKind;
  displayName: string;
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
  animState: EnemyAnimState;
  frameIndex: number;
  spriteScale: number;
  hitFlashTimer: number;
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
  personalPassives: Record<PersonalPassiveId, number>;
  state: PlayerActionState;
  cooldowns: Record<string, number>;
}

export interface GameEvents {
  'input:move': { axis: -1 | 0 | 1 };
  'input:jump': Record<string, never>;
  'input:aim': { x: number; y: number };
  'input:action': { action: PlayerActionState; heroId?: string };
  'input:revive': Record<string, never>;
  'input:toggle_auto_fire': { enabled: boolean };
  'input:toggle_pause': { paused: boolean };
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
    cooldowns: Record<string, number>;
  };
  'player:leveled_up': {
    id: string;
    level: number;
    exp: number;
    expToNextLevel: number;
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
    groundY: number;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    fuseSeconds?: number;
  };
  'player:died': { heroId?: string };
  'player:revived': { heroId?: string };

  'level:spawn_enemy': { kind: RegularEnemyKind; x: number; y: number };
  'level:spawn_boss': { kind: BossKind; x: number; y: number };
  'level:reset_enemies': Record<string, never>;
  'level:set_map': { mapNumber: number };
  'level:targets_updated': { targets: TargetSnapshot[] };
  'level:bosses_updated': { targets: TargetSnapshot[] };
  'level:target_attacked_player': { damage: number };
  'level:phase_started': { mapNumber: number; phaseIndex: number };
  'level:phase_cleared': { mapNumber: number; phaseIndex: number };
  'level:map_cleared': { mapNumber: number };
  'level:target_defeated': {
    id: number;
    kind: EnemyKind;
    score: number;
    killerId?: string;
    x: number;
    y: number;
    totalDefeated: number;
  };
  'level:stage_progress': {
    mapNumber: number;
    totalMaps: number;
    phaseIndex: number;
    totalPhases: number;
    phaseRemaining: number;
    phaseTotal: number;
    mapRemaining: number;
    mapTotal: number;
    breakRemaining: number;
    hasBossInPhase: boolean;
    completedAllMaps: boolean;
  };

  'enemy:projectile_spawned': {
    kind: 'stone';
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    damage: number;
    speed: number;
  };
  'enemy:boss_attacked': {
    kind: BossKind;
    x: number;
    y: number;
    damage: number;
  };

  'combat:projectile_hit': {
    targetId: number;
    attackerId?: string;
    damage: number;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    isWeakSpot?: boolean;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
  };
  'combat:dot_tick': {
    x: number;
    y: number;
    damage: number;
  };
  'combat:projectile_fired_count': { totalFired: number };
  'economy:currency_updated': {
    totalCopper: number;
    gold: number;
    silver: number;
    copper: number;
  };
  'economy:add_copper': { amount: number; reason?: string; x?: number; y?: number };

  'squad:updated': {
    heroes: HeroSummary[];
    activeHeroId: string;
    teamPassives: Record<TeamPassiveId, number>;
    nightsCleared: number;
    expMultiplier: number;
    coinMultiplier: number;
  };
  'squad:select_hero': { heroId: string };
  'squad:set_slot': { slotId: HeroSlotId; heroClass: HeroClass | null };
  'squad:set_position': { slotId: HeroSlotId; x: number; y: number };
  'squad:upgrade_team_passive': { passiveId: TeamPassiveId };
  'squad:upgrade_personal_passive': { heroId: string; passiveId: PersonalPassiveId };
}
