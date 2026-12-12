import type { ProjectileKind } from '../../shared/types';

export const GUNNER_AUDIO_FILES = {
  machineGun: '/assets/aistudio/machine-gun-sfx_353e9571.mp3',
  gunShotSingle: '/assets/aistudio/gun-shot_41977b27.mp3',
  gunShotEcho: '/assets/aistudio/gun-shot-and-echo_cee18db7.mp3',
  gunBazooka: '/assets/aistudio/gun-bazooka_053df14f.mp3',
  shotgun: '/assets/aistudio/shotgun_8eea2e0e.mp3',
  grenadeLauncher: '/assets/aistudio/grenade-launcher_d17c827c.mp3',
  explosion: '/assets/aistudio/explosion_0fa67c87.mp3',
  gunReload: '/assets/aistudio/gun-reload_c1acdf30.mp3',
} as const;

export const SWORDMAN_AUDIO_FILES = {
  swordNormal: '/assets/aistudio/sword-chem_59748b05.mp3',
  swordSkill1: '/assets/aistudio/sword-attack-flame_38aa6bde.mp3',
  swordSkill2: '/assets/aistudio/sword-attack-wind_78374ed8.mp3',
  swordSkill3: '/assets/aistudio/hero-skill-attack-thrust_0ece5920.mp3',
  swordSkill4: '/assets/aistudio/hero-skill-attack-chem3_76b068cf.mp3',
  swordSkill5: '/assets/aistudio/sword-attack-final_13f8ffc5.mp3',
} as const;

export const ARCHER_AUDIO_FILES = {
  arrowShot: '/assets/aistudio/arrow-shot_3d8d01e5.mp3',
  arrowSkill1: '/assets/aistudio/arrow-skill1_4839635c.mp3',
  arrowSkill2: '/assets/aistudio/arrow-skill2_bae7eef6.mp3',
  arrowSkill4: '/assets/aistudio/arrow-skill4_5b3fd4fd.mp3',
  arrowSkill5: '/assets/aistudio/arrow-skill5_8357935b.mp3',
} as const;

export const MONK_AUDIO_FILES = {
  monkHealSingle: '/assets/aistudio/holy-healing-spell_80c6fe5e.mp3',
  monkBuffShield: '/assets/aistudio/monk-buff-shield_e95f020a.mp3',
  monkBuffAtk: '/assets/aistudio/monk-buff-atk_cc1b799d.mp3',
  monkHealAll: '/assets/aistudio/monk-buff-heal-all_dbc9764b.mp3',
} as const;

export type SynthShotKind = Exclude<
  ProjectileKind,
  | 'bullet'
  | 'gun_pierce_small'
  | 'bazooka_rocket'
  | 'shotgun_pellet'
  | 'grenade'
  | 'arrow'
  | 'ice_pierce'
  | 'ice_rain'
  | 'wind_volley'
  | 'light_beam'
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
>;

export const SYNTH_SHOT_FREQS: Record<SynthShotKind, [number, number, OscillatorType]> = {
  fire_phoenix: [340, 120, 'sawtooth'],
  flamethrower_flame: [260, 180, 'sawtooth'],
};
