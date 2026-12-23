import type { ProjectileKind } from '../../shared/types';

export interface DamagePopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  isCrit?: boolean;
  age: number;
  lifetime: number;
}

export const PROJECTILE_POPUP_COLORS: Record<ProjectileKind, string> = {
  arrow: '#f8fafc',
  ice_pierce: '#38bdf8',
  ice_rain: '#7dd3fc',
  fire_phoenix: '#fb923c',
  wind_volley: '#4ade80',
  light_beam: '#facc15',
  bullet: '#fef08a',
  gun_pierce_small: '#7dd3fc',
  bazooka_rocket: '#fb923c',
  shotgun_pellet: '#fed7aa',
  flamethrower_flame: '#f97316',
  grenade: '#ef4444',
  gravity_cannon: '#a855f7',
  sword_slash: '#e2e8f0',
  sword_fire: '#fb923c',
  sword_tornado: '#5eead4',
  sword_lightning: '#fde047',
  sword_wave: '#38bdf8',
  sword_pillar: '#67e8f9',
  monk_heal_single: '#4ade80',
  monk_shield_single: '#38bdf8',
  monk_buff_damage: '#fb923c',
  monk_heal_all: '#4ade80',
  monk_revive: '#fde047',
  mage_bolt: '#c084fc',
  mage_beam: '#a855f7',
  mage_lightning_chain: '#fde047',
  mage_frozen: '#67e8f9',
  mage_flame: '#fb923c',
  mage_lightning_strike: '#facc15',
  pala_normal: '#fef08a',
  pala_earth_wave: '#d6d3d1',
  pala_shield: '#fde047',
  pala_shield_bash: '#facc15',
  pala_holy_jump: '#fef08a',
  pala_immortal: '#fde047',
};

export function createTextPopup(
  id: number,
  x: number,
  y: number,
  text: string,
  color: string,
  isCrit = false,
  lifetime = 0.9
): DamagePopup {
  return { id, x, y, text, color, isCrit, age: 0, lifetime };
}

export function createDamagePopup(
  id: number,
  damage: number,
  projectileType: ProjectileKind,
  x: number,
  y: number,
  isWeakSpot = false
): DamagePopup {
  return {
    id,
    x: x + (Math.random() * 14 - 7),
    y: y - (isWeakSpot ? 34 : 28),
    text: `-${damage}`,
    color: isWeakSpot ? '#f97316' : PROJECTILE_POPUP_COLORS[projectileType],
    isCrit: isWeakSpot,
    age: 0,
    lifetime: isWeakSpot ? 0.9 : 0.75,
  };
}

export function advancePopups(popups: readonly DamagePopup[], dt: number): DamagePopup[] {
  return popups
    .map((p) => ({ ...p, y: p.y - 38 * dt, age: p.age + dt }))
    .filter((p) => p.age < p.lifetime);
}
