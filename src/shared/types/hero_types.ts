export type FacingDirection = -1 | 1;

export type GameSpeedMultiplier = 1 | 1.5 | 2 | 3;

export type ArmorType = 'light' | 'medium' | 'heavy';

export type DamageType = 'slash' | 'thrust' | 'crush' | 'magic';

export type HeroClass = 'archer' | 'gunner' | 'swordman' | 'monk' | 'mage' | 'paladin';

export type HeroSlotId =
  | 'tower'
  | 'wall'
  | 'ground_0'
  | 'ground_1'
  | 'ground_2'
  | 'ground_3'
  | 'melee_0'
  | 'melee_1';

export type TeamPassiveId =
  | 'cook'
  | 'insurance'
  | 'rich'
  | 'heal'
  | 'shield'
  | 'focus'
  | 'defender'
  | 'threat'
  | 'reflect';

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
  | 'gun_gravity_cannon'
  | 'reload'
  | 'sword_fire'
  | 'sword_tornado'
  | 'sword_lightning'
  | 'sword_wave'
  | 'sword_pillar'
  | 'monk_heal_single'
  | 'monk_shield_single'
  | 'monk_buff_damage'
  | 'monk_heal_all'
  | 'monk_revive'
  | 'mage_beam'
  | 'mage_lightning_chain'
  | 'mage_frozen'
  | 'mage_flame'
  | 'mage_lightning_strike'
  | 'pala_earth_wave'
  | 'pala_shield'
  | 'pala_shield_bash'
  | 'pala_holy_jump'
  | 'pala_immortal';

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
  | 'grenade'
  | 'gravity_cannon'
  | 'sword_slash'
  | 'sword_fire'
  | 'sword_tornado'
  | 'sword_lightning'
  | 'sword_wave'
  | 'sword_pillar'
  | 'monk_heal_single'
  | 'monk_shield_single'
  | 'monk_buff_damage'
  | 'monk_heal_all'
  | 'monk_revive'
  | 'mage_bolt'
  | 'mage_beam'
  | 'mage_lightning_chain'
  | 'mage_frozen'
  | 'mage_flame'
  | 'mage_lightning_strike'
  | 'pala_normal'
  | 'pala_earth_wave'
  | 'pala_shield'
  | 'pala_shield_bash'
  | 'pala_holy_jump'
  | 'pala_immortal';

export type MonkBuffKind = 'monk_shield_single' | 'monk_buff_damage' | 'monk_heal_all';

export type { AnimationClipMeta, HeroSummary, SpriteFrameMeta } from './hero_summary_types';
