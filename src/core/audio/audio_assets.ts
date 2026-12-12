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

export type SynthShotKind = Exclude<
  ProjectileKind,
  'bullet' | 'gun_pierce_small' | 'bazooka_rocket' | 'shotgun_pellet' | 'grenade'
>;

export const SYNTH_SHOT_FREQS: Record<SynthShotKind, [number, number, OscillatorType]> = {
  arrow: [540, 210, 'triangle'],
  ice_pierce: [780, 320, 'sine'],
  ice_rain: [920, 440, 'sine'],
  fire_phoenix: [340, 120, 'sawtooth'],
  wind_volley: [660, 390, 'triangle'],
  light_beam: [520, 880, 'sawtooth'],
  flamethrower_flame: [260, 180, 'sawtooth'],
  sword_slash: [420, 140, 'triangle'],
  sword_fire: [360, 110, 'sawtooth'],
  sword_tornado: [480, 220, 'sine'],
  sword_lightning: [880, 260, 'sawtooth'],
  sword_wave: [610, 280, 'triangle'],
  sword_pillar: [240, 740, 'sawtooth'],
  monk_heal_single: [520, 780, 'sine'],
  monk_shield_single: [440, 660, 'triangle'],
  monk_buff_damage: [360, 720, 'sawtooth'],
  monk_heal_all: [580, 920, 'sine'],
};
