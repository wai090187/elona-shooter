import type { DamageType, EnemyProjectileKind, FacingDirection, ProjectileKind } from '../../shared/types';

export type {
  ActiveEffect,
  ProjectileStatEntry,
  SpawnEnemyProjectilePayload,
} from './combat_effect_types';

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
  attackerId?: number;
  kind: EnemyProjectileKind;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  laneY: number;
  targetHeroId?: string;
  hitsWall?: boolean;
  ignoresHeavyArmor?: boolean;
  pierceAllHeroesToWall?: boolean;
  hitHeroIds?: Set<string>;
  x: number;
  y: number;
  age: number;
  duration: number;
  damage: number;
  damageType: DamageType;
  rotation: number;
  splashRadius?: number;
  dotDps?: number;
  dotDuration?: number;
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
