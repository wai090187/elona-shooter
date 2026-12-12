export type FacingDirection = -1 | 1;

export type ArmorType = 'light' | 'medium' | 'heavy';

export type DamageType = 'slash' | 'thrust' | 'crush' | 'magic';

export type HeroClass = 'archer' | 'gunner' | 'swordman' | 'monk';

export type HeroSlotId =
  | 'tower'
  | 'wall'
  | 'ground_0'
  | 'ground_1'
  | 'ground_2'
  | 'ground_3'
  | 'melee_0'
  | 'melee_1';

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
  | 'reload'
  | 'sword_fire'
  | 'sword_tornado'
  | 'sword_lightning'
  | 'sword_wave'
  | 'sword_pillar'
  | 'monk_heal_single'
  | 'monk_shield_single'
  | 'monk_buff_damage'
  | 'monk_heal_all';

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
  | 'sword_slash'
  | 'sword_fire'
  | 'sword_tornado'
  | 'sword_lightning'
  | 'sword_wave'
  | 'sword_pillar'
  | 'monk_heal_single'
  | 'monk_shield_single'
  | 'monk_buff_damage'
  | 'monk_heal_all';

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

export type MonkBuffKind = 'monk_shield_single' | 'monk_buff_damage' | 'monk_heal_all';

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
  reviveRemaining: number;
  reviveTotal: number;
  damageBuffPercent?: number;
  damageBuffRemaining?: number;
  shieldBuffRemaining?: number;
  healBuffRemaining?: number;
  healBuffPerSec?: number;
  activeVisualBuff?: MonkBuffKind | null;
  personalPassives: Record<PersonalPassiveId, number>;
  state: PlayerActionState;
  cooldowns: Record<string, number>;
}
