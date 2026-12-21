import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass, PlayerActionState } from '../shared/types';

export interface ActionButtonDef {
  action: PlayerActionState;
  label: string;
  hotkey: string;
  group: 'stance' | 'weapon';
}

export function getHeroArsenalTitle(heroClass: HeroClass): string {
  if (heroClass === 'gunner') return 'Gunner Arsenal';
  if (heroClass === 'swordman') return 'Swordman Blade Arts';
  if (heroClass === 'paladin') return 'Paladin Holy Arts';
  if (heroClass === 'monk') return 'Monk Wall Support';
  if (heroClass === 'mage') return 'Mage Arcane';
  return 'Archer Bow';
}

const STANCE_FULL: ActionButtonDef[] = [
  { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
  { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
  { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
];

const STANCE_NO_JUMP: ActionButtonDef[] = STANCE_FULL.filter((b) => b.action !== 'jump');

function buildWeaponButtons(entries: Array<[PlayerActionState, string, string]>): ActionButtonDef[] {
  return entries.map(([action, label, hotkey]) => ({ action, label, hotkey, group: 'weapon' }));
}

export function getHeroActionButtons(heroClass: HeroClass): ActionButtonDef[] {
  const skills = runtimeConfig[heroClass].skills;
  if (heroClass === 'gunner') {
    return [
      ...buildWeaponButtons([
        ['gun_pierce_recoil', skills.gun_pierce_recoil.label, '1'],
        ['gun_grenade_trio', skills.gun_grenade_trio.label, '2'],
        ['gun_shotgun', skills.gun_shotgun.label, '3'],
        ['gun_flamethrower', skills.gun_flamethrower.label, '4'],
        ['gun_gravity_cannon', skills.gun_gravity_cannon.label, '5'],
      ]),
      ...STANCE_NO_JUMP,
    ];
  }
  if (heroClass === 'swordman') {
    return [
      ...buildWeaponButtons([
        ['sword_fire', skills.sword_fire.label, '1'],
        ['sword_tornado', skills.sword_tornado.label, '2'],
        ['sword_lightning', skills.sword_lightning.label, '3'],
        ['sword_wave', skills.sword_wave.label, '4'],
        ['sword_pillar', skills.sword_pillar.label, '5'],
      ]),
      ...STANCE_FULL,
    ];
  }
  if (heroClass === 'monk') {
    return [
      ...buildWeaponButtons([
        ['monk_heal_single', skills.monk_heal_single.label, '1'],
        ['monk_shield_single', skills.monk_shield_single.label, '2'],
        ['monk_buff_damage', skills.monk_buff_damage.label, '3'],
        ['monk_heal_all', skills.monk_heal_all.label, '4'],
        ['monk_revive', skills.monk_revive.label, '5'],
      ]),
      ...STANCE_NO_JUMP,
    ];
  }
  if (heroClass === 'mage') {
    return [
      ...buildWeaponButtons([
        ['mage_beam', skills.mage_beam.label, '1'],
        ['mage_lightning_chain', skills.mage_lightning_chain.label, '2'],
        ['mage_frozen', skills.mage_frozen.label, '3'],
        ['mage_flame', skills.mage_flame.label, '4'],
        ['mage_lightning_strike', skills.mage_lightning_strike.label, '5'],
      ]),
      ...STANCE_FULL,
    ];
  }
  if (heroClass === 'paladin') {
    return [
      ...buildWeaponButtons([
        ['pala_earth_wave', skills.pala_earth_wave.label, '1'],
        ['pala_shield', skills.pala_shield.label, '2'],
        ['pala_shield_bash', skills.pala_shield_bash.label, '3'],
        ['pala_holy_jump', skills.pala_holy_jump.label, '4'],
        ['pala_immortal', skills.pala_immortal.label, '5'],
      ]),
      ...STANCE_FULL,
    ];
  }
  return [
    ...buildWeaponButtons([
      ['skill_ice_pierce', skills.skill_ice_pierce.label, '1'],
      ['skill_ice_rain', skills.skill_ice_rain.label, '2'],
      ['skill_fire_phoenix', skills.skill_fire_phoenix.label, '3'],
      ['skill_wind_volley', skills.skill_wind_volley.label, '4'],
      ['skill_light_beam', skills.skill_light_beam.label, '5'],
    ]),
    ...STANCE_FULL,
  ];
}
