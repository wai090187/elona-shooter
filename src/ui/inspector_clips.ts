import {
  getGunnerAnimationDefinitions,
  getGunnerProjectileDefinitions,
  type LoadedGunnerAtlas,
} from '../features/player/gunner_atlas';
import {
  getAnimationDefinitions,
  getProjectileDefinitions,
  type LoadedSpriteAtlas,
} from '../features/player/sprite_atlas';
import {
  getMageAnimationDefinitions,
  getMageEffectDefinitions,
  type LoadedMageAtlas,
} from '../features/player/mage_atlas';
import {
  getMonkAnimationDefinitions,
  getMonkEffectDefinitions,
  type LoadedMonkAtlas,
} from '../features/player/monk_atlas';
import { getPaladinAnimationDefinitions, type LoadedPaladinAtlas } from '../features/player/paladin_atlas';
import { getSwordmanAnimationDefinitions, type LoadedSwordmanAtlas } from '../features/player/swordman_atlas';
import type { HeroClass, PlayerActionState, SpriteFrameMeta } from '../shared/types';

type ClipOption = { key: PlayerActionState; label: string };

const CLIP_ORDERS: Record<HeroClass, ClipOption[]> = {
  archer: [
    { key: 'idle', label: 'Idle' }, { key: 'shoot', label: 'Aimed Shot' }, { key: 'move', label: 'Move' },
    { key: 'jump', label: 'Jump' }, { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'skill_ice_pierce', label: 'Frost Lance' }, { key: 'skill_ice_rain', label: 'Glacial Volley' },
    { key: 'skill_fire_phoenix', label: 'Phoenix Arrow' }, { key: 'skill_wind_volley', label: 'Gale Tri-Shot' },
    { key: 'skill_light_beam', label: 'Solar Judgment' },
  ],
  gunner: [
    { key: 'idle', label: 'Idle' }, { key: 'shoot', label: 'Rapid Burst' }, { key: 'reload', label: 'Reload' },
    { key: 'move', label: 'Move' }, { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'gun_pierce_recoil', label: 'Recoil Piercer' }, { key: 'gun_grenade_trio', label: '3x Grenades' },
    { key: 'gun_shotgun', label: 'Knockback Shotgun' }, { key: 'gun_flamethrower', label: 'Flamethrower' },
    { key: 'gun_gravity_cannon', label: 'Pháo Trọng Trường' }, { key: 'gun_bazooka', label: 'Long Bazooka' },
  ],
  swordman: [
    { key: 'idle', label: 'Idle' }, { key: 'move', label: 'Run' }, { key: 'jump', label: 'Jump Slash' },
    { key: 'shoot', label: 'Sword Cleave' }, { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'sword_fire', label: 'Flame Cleave' }, { key: 'sword_tornado', label: 'Tornado Spin' },
    { key: 'sword_lightning', label: 'Thunder Dash' }, { key: 'sword_wave', label: 'Gale Crescent' },
    { key: 'sword_pillar', label: 'Sacred Pillar' },
  ],
  monk: [
    { key: 'idle', label: 'Idle' }, { key: 'move', label: 'Walk' }, { key: 'shoot', label: 'Prayer Cast' },
    { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'monk_heal_single', label: 'Heal 1 Hero' }, { key: 'monk_shield_single', label: 'Buff Shield' },
    { key: 'monk_buff_damage', label: 'Buff Damage' }, { key: 'monk_heal_all', label: 'Heal All' },
    { key: 'monk_revive', label: 'Revive Hero' },
  ],
  mage: [
    { key: 'idle', label: 'Idle' }, { key: 'move', label: 'Walk' }, { key: 'jump', label: 'Jump' },
    { key: 'shoot', label: 'Arcane Bolt' }, { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'mage_beam', label: 'Arcane Beam' }, { key: 'mage_lightning_chain', label: 'Lightning Chain' },
    { key: 'mage_frozen', label: 'Frozen Nova' }, { key: 'mage_flame', label: 'Flame Carpet' },
    { key: 'mage_lightning_strike', label: 'Lightning Strike' },
  ],
  paladin: [
    { key: 'idle', label: 'Idle' }, { key: 'move', label: 'March' }, { key: 'jump', label: 'Jump' },
    { key: 'shoot', label: 'Holy Smash' }, { key: 'hurt', label: 'Hurt' }, { key: 'death', label: 'Death' },
    { key: 'pala_earth_wave', label: 'Earth Wave' }, { key: 'pala_shield', label: 'Holy Aegis' },
    { key: 'pala_shield_bash', label: 'Shield Bash' }, { key: 'pala_holy_jump', label: 'Holy Jump' },
    { key: 'pala_immortal', label: 'Immortal Guardian' },
  ],
};

export const HERO_INSPECTOR_TITLES: Record<HeroClass, string> = {
  archer: 'Archer',
  gunner: 'Gunner',
  swordman: 'Swordman',
  paladin: 'Paladin',
  monk: 'Monk',
  mage: 'Mage',
};

export interface InspectorAtlases {
  atlas: LoadedSpriteAtlas;
  gunnerAtlas: LoadedGunnerAtlas;
  swordmanAtlas: LoadedSwordmanAtlas;
  paladinAtlas: LoadedPaladinAtlas;
  monkAtlas: LoadedMonkAtlas;
  mageAtlas: LoadedMageAtlas;
}

export function resolveInspectorAtlasData(heroClass: HeroClass, a: InspectorAtlases) {
  const animations =
    heroClass === 'gunner' ? getGunnerAnimationDefinitions() :
    heroClass === 'swordman' ? getSwordmanAnimationDefinitions() :
    heroClass === 'paladin' ? getPaladinAnimationDefinitions() :
    heroClass === 'monk' ? getMonkAnimationDefinitions() :
    heroClass === 'mage' ? getMageAnimationDefinitions() :
    getAnimationDefinitions();

  const projectiles: Record<string, { frames: SpriteFrameMeta[]; impactFrames?: SpriteFrameMeta[] }> =
    heroClass === 'gunner' ? getGunnerProjectileDefinitions() :
    heroClass === 'swordman' || heroClass === 'paladin' ? {} :
    heroClass === 'monk' ? getMonkEffectDefinitions() :
    heroClass === 'mage' ? getMageEffectDefinitions() :
    getProjectileDefinitions();

  const urlsByFile =
    heroClass === 'gunner' ? a.gunnerAtlas.urlsByFile :
    heroClass === 'swordman' ? a.swordmanAtlas.urlsByFile :
    heroClass === 'paladin' ? a.paladinAtlas.urlsByFile :
    heroClass === 'monk' ? a.monkAtlas.urlsByFile :
    heroClass === 'mage' ? a.mageAtlas.urlsByFile :
    a.atlas.urlsByFile;

  return { animations, projectiles, clipOrder: CLIP_ORDERS[heroClass], urlsByFile };
}
