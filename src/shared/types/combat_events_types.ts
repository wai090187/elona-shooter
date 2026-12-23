import type { DamageType, ProjectileKind } from './hero_types';

export interface CombatAndEconomyEvents {
  'combat:projectile_hit': {
    targetId: number;
    attackerId?: string;
    damage: number;
    damageType?: DamageType;
    damageMultiplier?: number;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    isCrit?: boolean;
    isWeakSpot?: boolean;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    stunDuration?: number;
  };
  'combat:dot_tick': {
    x: number;
    y: number;
    damage: number;
    attackerId?: string;
    projectileType?: ProjectileKind;
  };
  'combat:explosion': {
    kind: 'fire' | 'bazooka' | 'grenade';
    x: number;
    y: number;
  };
  'combat:wall_reflect_hit': {
    targetId: number;
    damage: number;
  };
  'combat:wall_reflected': {
    x: number;
    y: number;
    damage: number;
  };
  'combat:dodged': {
    x: number;
    y: number;
    isHero: boolean;
    targetId?: number;
    heroId?: string;
  };
  'combat:projectile_fired_count': { totalFired: number };
  'economy:currency_updated': {
    totalCopper: number;
    gold: number;
    silver: number;
    copper: number;
  };
  'economy:add_copper': { amount: number; reason?: string; x?: number; y?: number };
}
