export type FacingDirection = -1 | 1;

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
  | 'skill_light_beam';

export type ProjectileKind =
  | 'arrow'
  | 'ice_pierce'
  | 'ice_rain'
  | 'fire_phoenix'
  | 'wind_volley'
  | 'light_beam';

export type EnemyKind =
  | 'goblin'
  | 'slime'
  | 'bird'
  | 'monkey_thrower'
  | 'white_bear'
  | 'slime_boss'
  | 'mouse_pike'
  | 'ghost_blade';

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
  y: number; // ground lane depth Y
  hoverHeight: number; // vertical altitude above ground lane Y (0 for ground enemies, >0 for flying)
  hitboxOffsetY: number;
  hitboxHeight: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dying: boolean;
  animState: EnemyAnimState;
  frameIndex: number;
  spriteScale: number;
  hitFlashTimer: number;
}

export interface GameEvents {
  'input:move': { axis: -1 | 0 | 1 };
  'input:jump': Record<string, never>;
  'input:aim': { x: number; y: number };
  'input:action': { action: PlayerActionState };
  'input:revive': Record<string, never>;
  'input:toggle_auto_fire': { enabled: boolean };
  'input:toggle_pause': { paused: boolean };
  'input:select_preview_clip': { clip: PlayerActionState; frameIndex?: number };

  'player:state_changed': {
    state: PlayerActionState;
    frameIndex: number;
    totalFrames: number;
    hp: number;
    maxHp: number;
    cooldowns: Record<string, number>;
  };
  'player:bow_draw': { action: PlayerActionState };
  'player:projectile_spawned': {
    projectileType: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    angle: number;
    aimX: number;
    aimY: number;
    damage: number;
    groundY: number;
  };
  'player:died': Record<string, never>;
  'player:revived': Record<string, never>;

  'level:spawn_enemy': { kind: EnemyKind; x: number; y: number };
  'level:reset_enemies': Record<string, never>;
  'level:targets_updated': { targets: TargetSnapshot[] };
  'level:target_attacked_player': { damage: number };
  'level:target_defeated': { id: number; kind: EnemyKind; totalDefeated: number };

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
    kind: 'slime_boss' | 'ghost_blade';
    x: number;
    y: number;
    damage: number;
  };

  'combat:projectile_hit': {
    targetId: number;
    damage: number;
    projectileType: ProjectileKind;
    x: number;
    y: number;
  };
  'combat:projectile_fired_count': { totalFired: number };
}
