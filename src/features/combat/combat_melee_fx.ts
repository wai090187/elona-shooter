import type { FacingDirection, ProjectileKind } from '../../shared/types';
import type { ActiveEffect } from './combat_types';

export function createMeleeEffect(
  id: number,
  kind: ProjectileKind,
  x: number,
  y: number,
  direction: FacingDirection,
  radius: number,
  comboStep?: 1 | 2 | 3
): ActiveEffect | null {
  if (kind === 'sword_slash') {
    return { id, type: 'sword_slash_arc', x, y, direction, radius, age: 0, lifetime: 0.24 };
  }
  if (kind === 'sword_fire') {
    return { id, type: 'sword_fire_arc', x, y, direction, radius, age: 0, lifetime: 0.36 };
  }
  if (kind === 'sword_tornado') {
    return { id, type: 'sword_tornado_ring', x, y, direction, length: radius, age: 0, lifetime: 0.45 };
  }
  if (kind === 'sword_lightning') {
    return { id, type: 'sword_lightning_bolt', x, y, direction, length: radius, age: 0, lifetime: 0.34 };
  }
  if (kind === 'sword_wave') {
    return {
      id,
      type: 'sword_combo_slash',
      x,
      y,
      direction,
      radius,
      comboStep: comboStep ?? 1,
      age: 0,
      lifetime: comboStep === 3 ? 0.34 : 0.24,
    };
  }
  if (kind === 'sword_pillar') {
    return { id, type: 'sword_pillar_shock', x, y, direction, radius, age: 0, lifetime: 0.56 };
  }
  if (kind === 'pala_normal') {
    return { id, type: 'pala_normal_cleave', x, y, direction, radius, age: 0, lifetime: 0.28 };
  }
  if (kind === 'pala_shield') {
    return { id, type: 'pala_shield_aura', x, y, direction, radius, age: 0, lifetime: 0.48 };
  }
  if (kind === 'pala_shield_bash') {
    return { id, type: 'pala_shield_bash_fx', x, y, direction, length: radius, age: 0, lifetime: 0.34 };
  }
  if (kind === 'pala_holy_jump') {
    return {
      id,
      type: 'pala_holy_jump_fx',
      x,
      y,
      direction,
      length: radius,
      comboStep: comboStep ?? 2,
      age: 0,
      lifetime: (comboStep ?? 2) >= 2 ? 0.48 : 0.26,
    };
  }
  if (kind === 'pala_immortal') {
    return { id, type: 'pala_immortal_fx', x, y, direction, radius, age: 0, lifetime: 0.6 };
  }
  return null;
}

export function createMuzzleEffect(
  id: number,
  projectileType: ProjectileKind,
  x: number,
  y: number,
  direction: FacingDirection
): ActiveEffect | null {
  if (projectileType === 'bullet') {
    return { id, type: 'muzzle_gun_burst', x, y, direction, age: 0, lifetime: 0.08 };
  }
  if (projectileType === 'gun_pierce_small') {
    return { id, type: 'muzzle_pierce_rail', x, y, direction, age: 0, lifetime: 0.24 };
  }
  if (projectileType === 'shotgun_pellet') {
    return { id, type: 'muzzle_shotgun', x, y, direction, age: 0, lifetime: 0.16 };
  }
  return null;
}
