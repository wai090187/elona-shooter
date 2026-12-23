import type { HeroClass, PlayerActionState } from '../shared/types';

export const archerActions: Record<string, PlayerActionState> = {
  KeyJ: 'shoot',
  Digit1: 'skill_ice_pierce',
  Digit2: 'skill_ice_rain',
  Digit3: 'skill_fire_phoenix',
  Digit4: 'skill_wind_volley',
  Digit5: 'skill_light_beam',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const gunnerActions: Record<string, PlayerActionState> = {
  KeyJ: 'shoot',
  Digit1: 'gun_pierce_recoil',
  Digit2: 'gun_grenade_trio',
  Digit3: 'gun_shotgun',
  Digit4: 'gun_flamethrower',
  Digit5: 'gun_gravity_cannon',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const swordmanActions: Record<string, PlayerActionState> = {
  KeyJ: 'shoot',
  Digit1: 'sword_fire',
  Digit2: 'sword_tornado',
  Digit3: 'sword_lightning',
  Digit4: 'sword_wave',
  Digit5: 'sword_pillar',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const monkActions: Record<string, PlayerActionState> = {
  KeyJ: 'monk_heal_single',
  Digit1: 'monk_heal_single',
  Digit2: 'monk_shield_single',
  Digit3: 'monk_buff_damage',
  Digit4: 'monk_heal_all',
  Digit5: 'monk_revive',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const mageActions: Record<string, PlayerActionState> = {
  KeyJ: 'shoot',
  Digit1: 'mage_beam',
  Digit2: 'mage_lightning_chain',
  Digit3: 'mage_frozen',
  Digit4: 'mage_flame',
  Digit5: 'mage_lightning_strike',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const paladinActions: Record<string, PlayerActionState> = {
  KeyJ: 'shoot',
  Digit1: 'pala_earth_wave',
  Digit2: 'pala_shield',
  Digit3: 'pala_shield_bash',
  Digit4: 'pala_holy_jump',
  Digit5: 'pala_immortal',
  KeyH: 'hurt',
  KeyK: 'death',
};

export const HERO_KEY_BINDINGS: Record<HeroClass, Record<string, PlayerActionState>> = {
  archer: archerActions,
  gunner: gunnerActions,
  swordman: swordmanActions,
  monk: monkActions,
  mage: mageActions,
  paladin: paladinActions,
};
