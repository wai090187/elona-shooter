import type { ProjectileKind } from '../../shared/types';

export const GUNNER_AUDIO_FILES = {
  machineGun: '/assets/aistudio/machine-gun-sfx_353e9571.mp3',
  gunShotSingle: '/assets/aistudio/gun-shot_41977b27.mp3',
  gunShotEcho: '/assets/aistudio/gun-shot-and-echo_cee18db7.mp3',
  gunBazooka: '/assets/aistudio/gun-bazooka_053df14f.mp3',
  shotgun: '/assets/aistudio/shotgun_8eea2e0e.mp3',
  gunFire: '/assets/aistudio/gun-fire_5fd7aed2.mp3',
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
  arrowSkill5: '/assets/aistudio/arrow-final2_ce275fea.mp3',
} as const;

export const MONK_AUDIO_FILES = {
  monkHealSingle: '/assets/aistudio/holy-healing-spell_80c6fe5e.mp3',
  monkBuffShield: '/assets/aistudio/monk-buff-shield_e95f020a.mp3',
  monkBuffAtk: '/assets/aistudio/monk-buff-atk_cc1b799d.mp3',
  monkHealAll: '/assets/aistudio/monk-buff-heal-all_dbc9764b.mp3',
} as const;

export const MAGE_AUDIO_FILES = {
  mageSkill1: '/assets/aistudio/mage-skill1-2_bee28603.mp3',
  mageSkill2: '/assets/aistudio/mage-skill2-2_3b8a572c.mp3',
  mageSkill3: '/assets/aistudio/mage-skill3-2_425a8cde.mp3',
  mageSkill4: '/assets/aistudio/mage-skill4-3_5fd7aed2.mp3',
  mageSkill5: '/assets/aistudio/mage-skill5_d9552b9c.mp3',
} as const;

export type SynthShotKind = Exclude<
  ProjectileKind,
  | 'bullet'
  | 'gun_pierce_small'
  | 'bazooka_rocket'
  | 'shotgun_pellet'
  | 'flamethrower_flame'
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
  | 'monk_revive'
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
  | 'pala_immortal'
>;

export type PaladinSynthKind =
  | 'pala_normal'
  | 'pala_earth_wave'
  | 'pala_shield'
  | 'pala_shield_bash'
  | 'pala_holy_jump_takeoff'
  | 'pala_holy_jump_land'
  | 'pala_immortal';

export const SYNTH_SHOT_FREQS: Record<SynthShotKind, [number, number, OscillatorType]> = {
  fire_phoenix: [340, 120, 'sawtooth'],
  mage_bolt: [520, 230, 'triangle'],
  gravity_cannon: [180, 52, 'sawtooth'],
};

export interface SkillDefaultAudioSpec {
  url?: string;
  baseVolume: number;
  debounceMs: number;
  isSynthDefault?: boolean;
}

export const SKILL_DEFAULT_AUDIO_MAP: Record<ProjectileKind, SkillDefaultAudioSpec> = {
  bullet: { url: GUNNER_AUDIO_FILES.gunShotSingle, baseVolume: 0.5, debounceMs: 60 },
  gun_pierce_small: { url: GUNNER_AUDIO_FILES.gunShotEcho, baseVolume: 0.5, debounceMs: 90 },
  bazooka_rocket: { url: GUNNER_AUDIO_FILES.gunBazooka, baseVolume: 0.55, debounceMs: 110 },
  shotgun_pellet: { url: GUNNER_AUDIO_FILES.shotgun, baseVolume: 0.5, debounceMs: 90 },
  flamethrower_flame: { url: GUNNER_AUDIO_FILES.gunFire, baseVolume: 0.55, debounceMs: 200 },
  grenade: { url: GUNNER_AUDIO_FILES.grenadeLauncher, baseVolume: 0.5, debounceMs: 100 },
  gravity_cannon: { baseVolume: 0.85, debounceMs: 250, isSynthDefault: true },

  arrow: { url: ARCHER_AUDIO_FILES.arrowShot, baseVolume: 0.5, debounceMs: 70 },
  ice_pierce: { url: ARCHER_AUDIO_FILES.arrowSkill1, baseVolume: 0.55, debounceMs: 100 },
  ice_rain: { url: ARCHER_AUDIO_FILES.arrowSkill2, baseVolume: 0.55, debounceMs: 120 },
  fire_phoenix: { baseVolume: 1, debounceMs: 90, isSynthDefault: true },
  wind_volley: { url: ARCHER_AUDIO_FILES.arrowSkill4, baseVolume: 0.52, debounceMs: 140 },
  light_beam: { url: ARCHER_AUDIO_FILES.arrowSkill5, baseVolume: 0.29, debounceMs: 140 },

  sword_slash: { url: SWORDMAN_AUDIO_FILES.swordNormal, baseVolume: 0.52, debounceMs: 70 },
  sword_fire: { url: SWORDMAN_AUDIO_FILES.swordSkill1, baseVolume: 0.56, debounceMs: 100 },
  sword_tornado: { url: SWORDMAN_AUDIO_FILES.swordSkill2, baseVolume: 0.26, debounceMs: 100 },
  sword_lightning: { url: SWORDMAN_AUDIO_FILES.swordSkill3, baseVolume: 0.26, debounceMs: 100 },
  sword_wave: { url: SWORDMAN_AUDIO_FILES.swordSkill4, baseVolume: 0.22, debounceMs: 120 },
  sword_pillar: { url: SWORDMAN_AUDIO_FILES.swordSkill5, baseVolume: 0.6, debounceMs: 140 },

  monk_heal_single: { url: MONK_AUDIO_FILES.monkHealSingle, baseVolume: 0.85, debounceMs: 150 },
  monk_shield_single: { url: MONK_AUDIO_FILES.monkBuffShield, baseVolume: 0.5, debounceMs: 150 },
  monk_buff_damage: { url: MONK_AUDIO_FILES.monkBuffAtk, baseVolume: 0.275, debounceMs: 150 },
  monk_heal_all: { url: MONK_AUDIO_FILES.monkHealAll, baseVolume: 0.48, debounceMs: 150 },
  monk_revive: { url: MONK_AUDIO_FILES.monkHealAll, baseVolume: 0.56, debounceMs: 150 },

  mage_bolt: { baseVolume: 1, debounceMs: 80, isSynthDefault: true },
  mage_beam: { url: MAGE_AUDIO_FILES.mageSkill1, baseVolume: 0.275, debounceMs: 120 },
  mage_lightning_chain: { url: MAGE_AUDIO_FILES.mageSkill2, baseVolume: 0.55, debounceMs: 140 },
  mage_frozen: { url: MAGE_AUDIO_FILES.mageSkill3, baseVolume: 0.58, debounceMs: 140 },
  mage_flame: { url: MAGE_AUDIO_FILES.mageSkill4, baseVolume: 0.55, debounceMs: 140 },
  mage_lightning_strike: { url: MAGE_AUDIO_FILES.mageSkill5, baseVolume: 0.62, debounceMs: 160 },

  pala_normal: { baseVolume: 1, debounceMs: 80, isSynthDefault: true },
  pala_earth_wave: { baseVolume: 1, debounceMs: 100, isSynthDefault: true },
  pala_shield: { baseVolume: 1, debounceMs: 100, isSynthDefault: true },
  pala_shield_bash: { baseVolume: 1, debounceMs: 100, isSynthDefault: true },
  pala_holy_jump: { baseVolume: 1, debounceMs: 100, isSynthDefault: true },
  pala_immortal: { baseVolume: 1, debounceMs: 100, isSynthDefault: true },
};
