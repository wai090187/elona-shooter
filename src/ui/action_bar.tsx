import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass, PlayerActionState } from '../shared/types';

interface ActionBarProps {
  heroClass: HeroClass;
  activeState: PlayerActionState;
  cooldowns: Record<string, number>;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  disabledSkills?: readonly string[];
  onTriggerAction: (action: PlayerActionState) => void;
}

interface ActionButtonDef {
  action: PlayerActionState;
  label: string;
  hotkey: string;
  group: 'stance' | 'weapon';
}

function getArcherButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.archer.skills;
  return [
    { action: 'skill_ice_pierce', label: skills.skill_ice_pierce.label, hotkey: '1', group: 'weapon' },
    { action: 'skill_ice_rain', label: skills.skill_ice_rain.label, hotkey: '2', group: 'weapon' },
    { action: 'skill_fire_phoenix', label: skills.skill_fire_phoenix.label, hotkey: '3', group: 'weapon' },
    { action: 'skill_wind_volley', label: skills.skill_wind_volley.label, hotkey: '4', group: 'weapon' },
    { action: 'skill_light_beam', label: skills.skill_light_beam.label, hotkey: '5', group: 'weapon' },
    { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

function getGunnerButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.gunner.skills;
  return [
    { action: 'gun_pierce_recoil', label: skills.gun_pierce_recoil.label, hotkey: '1', group: 'weapon' },
    { action: 'gun_bazooka', label: skills.gun_bazooka.label, hotkey: '2', group: 'weapon' },
    { action: 'gun_shotgun', label: skills.gun_shotgun.label, hotkey: '3', group: 'weapon' },
    { action: 'gun_flamethrower', label: skills.gun_flamethrower.label, hotkey: '4', group: 'weapon' },
    { action: 'gun_grenade_trio', label: skills.gun_grenade_trio.label, hotkey: '5', group: 'weapon' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

function getSwordmanButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.swordman.skills;
  return [
    { action: 'sword_fire', label: skills.sword_fire.label, hotkey: '1', group: 'weapon' },
    { action: 'sword_tornado', label: skills.sword_tornado.label, hotkey: '2', group: 'weapon' },
    { action: 'sword_lightning', label: skills.sword_lightning.label, hotkey: '3', group: 'weapon' },
    { action: 'sword_wave', label: skills.sword_wave.label, hotkey: '4', group: 'weapon' },
    { action: 'sword_pillar', label: skills.sword_pillar.label, hotkey: '5', group: 'weapon' },
    { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

function getMonkButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.monk.skills;
  return [
    { action: 'monk_heal_single', label: skills.monk_heal_single.label, hotkey: '1', group: 'weapon' },
    { action: 'monk_shield_single', label: skills.monk_shield_single.label, hotkey: '2', group: 'weapon' },
    { action: 'monk_buff_damage', label: skills.monk_buff_damage.label, hotkey: '3', group: 'weapon' },
    { action: 'monk_heal_all', label: skills.monk_heal_all.label, hotkey: '4', group: 'weapon' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

function getMageButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.mage.skills;
  return [
    { action: 'mage_beam', label: skills.mage_beam.label, hotkey: '1', group: 'weapon' },
    { action: 'mage_lightning_chain', label: skills.mage_lightning_chain.label, hotkey: '2', group: 'weapon' },
    { action: 'mage_frozen', label: skills.mage_frozen.label, hotkey: '3', group: 'weapon' },
    { action: 'mage_flame', label: skills.mage_flame.label, hotkey: '4', group: 'weapon' },
    { action: 'mage_lightning_strike', label: skills.mage_lightning_strike.label, hotkey: '5', group: 'weapon' },
    { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

function getPaladinButtons(): ActionButtonDef[] {
  const skills = runtimeConfig.paladin.skills;
  return [
    { action: 'pala_earth_wave', label: skills.pala_earth_wave.label, hotkey: '1', group: 'weapon' },
    { action: 'pala_shield', label: skills.pala_shield.label, hotkey: '2', group: 'weapon' },
    { action: 'pala_shield_bash', label: skills.pala_shield_bash.label, hotkey: '3', group: 'weapon' },
    { action: 'pala_holy_jump', label: skills.pala_holy_jump.label, hotkey: '4', group: 'weapon' },
    { action: 'pala_immortal', label: skills.pala_immortal.label, hotkey: '5', group: 'weapon' },
    { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
    { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
    { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
  ];
}

export function ActionBar({
  heroClass,
  activeState,
  cooldowns,
  ammo,
  maxAmmo,
  reloadRemaining,
  disabledSkills,
  onTriggerAction,
}: ActionBarProps) {
  const buttons =
    heroClass === 'gunner'
      ? getGunnerButtons()
      : heroClass === 'swordman'
      ? getSwordmanButtons()
      : heroClass === 'paladin'
      ? getPaladinButtons()
      : heroClass === 'monk'
      ? getMonkButtons()
      : heroClass === 'mage'
      ? getMageButtons()
      : getArcherButtons();
  const weaponButtons = buttons.filter((b) => b.group === 'weapon');
  const stanceButtons = buttons.filter((b) => b.group === 'stance');

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/80 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-400">
            {heroClass === 'gunner'
              ? 'Gunner Arsenal'
              : heroClass === 'swordman'
              ? 'Swordman Blade Arts'
              : heroClass === 'paladin'
              ? 'Paladin Holy Arts'
              : heroClass === 'monk'
              ? 'Monk Wall Support'
              : heroClass === 'mage'
              ? 'Mage Arcane'
              : 'Archer Bow'}
          </span>
          {weaponButtons.map((btn) => {
            const cd = cooldowns[btn.action] ?? 0;
            const isActive = activeState === btn.action;
            const skillCfg = runtimeConfig[heroClass].skills[btn.action];
            const isSkillDisabled =
              skillCfg?.enabled === false || Boolean(disabledSkills?.includes(btn.action));
            const isReloadBlocked =
              heroClass === 'gunner' &&
              (btn.action === 'shoot' || btn.action === 'gun_pierce_recoil') &&
              reloadRemaining > 0;
            const isCooling = cd > 0.05 || isReloadBlocked || isSkillDisabled;
            return (
              <button
                key={btn.action}
                type="button"
                onClick={() => onTriggerAction(btn.action)}
                disabled={isCooling}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSkillDisabled
                    ? 'bg-slate-900/70 text-slate-600 line-through cursor-not-allowed'
                    : isActive
                    ? 'bg-amber-500 text-slate-950'
                    : isCooling
                    ? 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                <span>{btn.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {isSkillDisabled
                    ? 'Tắt'
                    : isReloadBlocked
                    ? `Reload ${Math.ceil(reloadRemaining)}s`
                    : cd > 0.05
                    ? `${Math.ceil(cd)}s`
                    : btn.hotkey}
                </span>
              </button>
            );
          })}
          {heroClass === 'gunner' && (
            <span className="ml-1 font-mono text-xs tabular-nums text-amber-300">
              {reloadRemaining > 0
                ? `Thay đạn ${reloadRemaining.toFixed(1)}s`
                : `Đạn ${ammo}/${maxAmmo}`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stanceButtons.map((btn) => {
            const isActive = activeState === btn.action;
            return (
              <button
                key={btn.action}
                type="button"
                onClick={() => onTriggerAction(btn.action)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <span>{btn.label}</span>
                <span className={`font-mono text-[11px] ${isActive ? 'text-slate-900' : 'text-slate-400'}`}>
                  {btn.hotkey}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
