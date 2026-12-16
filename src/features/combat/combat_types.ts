import type {
  DamageType,
  EnemyProjectileKind,
  FacingDirection,
  ProjectileKind,
} from '../../shared/types';

export interface ActiveProjectile {
  id: number;
  attackerId: string;
  type: ProjectileKind;
  damageType: DamageType;
  x: number;
  y: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  angle: number;
  direction: FacingDirection;
  damage: number;
  critChancePercent: number;
  critDamagePercent: number;
  pierceLeft: number;
  hitRadius: number;
  splashRadius: number;
  knockbackX: number;
  dotDps: number;
  dotDuration: number;
  slowPercent: number;
  slowDuration: number;
  age: number;
  lifetime: number;
  maxRange: number;
  kind:
    | 'linear'
    | 'sky_drop'
    | 'beam'
    | 'flame'
    | 'grenade'
    | 'crosshair'
    | 'chain'
    | 'ground_zone'
    | 'aoe_burst';
  groundY: number;
  targetX: number;
  targetY: number;
  flightDuration: number;
  fuseTimer: number;
  landed: boolean;
  hitTargetIds: Set<number>;
  beamTicks: number;
}

export interface EnemyProjectile {
  id: number;
  kind: EnemyProjectileKind;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  laneY: number;
  targetHeroId?: string;
  hitsWall?: boolean;
  x: number;
  y: number;
  age: number;
  duration: number;
  damage: number;
  damageType: DamageType;
  rotation: number;
}

export interface ActiveEffect {
  id: number;
  type:
    | 'ice_rain_impact'
    | 'fire_explosion'
    | 'bazooka_explosion'
    | 'grenade_explosion'
    | 'enemy_bomb_explosion'
    | 'enemy_fireball_impact'
    | 'muzzle_gun_burst'
    | 'muzzle_pierce_rail'
    | 'pierce_hit_spark'
    | 'bullet_crosshair_impact'
    | 'muzzle_shotgun'
    | 'light_rain'
    | 'light_impact'
    | 'boss_slime_slam'
    | 'boss_ghost_slash'
    | 'weak_spot_crit'
    | 'sword_slash_arc'
    | 'sword_fire_arc'
    | 'sword_tornado_ring'
    | 'sword_lightning_bolt'
    | 'sword_combo_slash'
    | 'sword_pillar_shock'
    | 'mage_bolt_splash'
    | 'mage_lightning_chain'
    | 'mage_frozen_impact'
    | 'mage_lightning_strike_impact'
    | 'pala_normal_cleave'
    | 'pala_shield_aura'
    | 'pala_shield_bash_fx'
    | 'pala_holy_jump_fx'
    | 'pala_immortal_fx';
  x: number;
  y: number;
  direction: FacingDirection;
  comboStep?: 1 | 2 | 3;
  length?: number;
  radius?: number;
  chainPoints?: Array<{ x: number; y: number }>;
  age: number;
  lifetime: number;
}

export interface ProjectileStatEntry {
  speed: number;
  damage: number;
  damageType?: DamageType;
  pierce: number;
  hitRadius: number;
  splashRadius?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  slowPercent?: number;
  slowDuration?: number;
  fuseSeconds?: number;
  lifetime: number;
  maxRange?: number;
  kind:
    | 'linear'
    | 'sky_drop'
    | 'beam'
    | 'flame'
    | 'grenade'
    | 'crosshair'
    | 'chain'
    | 'ground_zone'
    | 'aoe_burst';
}

export interface SpawnProjectilePayload {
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
}

export interface SpawnEnemyProjectilePayload {
  kind: EnemyProjectileKind;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  laneY?: number;
  targetHeroId?: string;
  hitsWall?: boolean;
  damage: number;
  damageType?: DamageType;
  speed: number;
}
