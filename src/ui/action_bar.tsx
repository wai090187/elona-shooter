import playerStats from '../features/player/stats.json';
import gunnerStats from '../features/player/gunner_stats.json';
import type { HeroClass, PlayerActionState } from '../shared/types';

interface ActionBarProps {
  heroClass: HeroClass;
  activeState: PlayerActionState;
  cooldowns: Record<string, number>;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  onTriggerAction: (action: PlayerActionState) => void;
}

interface ActionButtonDef {
  action: PlayerActionState;
  label: string;
  hotkey: string;
  group: 'stance' | 'weapon';
}

const ARCHER_BUTTONS: ActionButtonDef[] = [
  { action: 'shoot', label: playerStats.skills.shoot.label, hotkey: 'J', group: 'weapon' },
  { action: 'quick_shot', label: playerStats.skills.quick_shot.label, hotkey: 'Q', group: 'weapon' },
  { action: 'skill_ice_pierce', label: playerStats.skills.skill_ice_pierce.label, hotkey: '1', group: 'weapon' },
  { action: 'skill_ice_rain', label: playerStats.skills.skill_ice_rain.label, hotkey: '2', group: 'weapon' },
  { action: 'skill_fire_phoenix', label: playerStats.skills.skill_fire_phoenix.label, hotkey: '3', group: 'weapon' },
  { action: 'skill_wind_volley', label: playerStats.skills.skill_wind_volley.label, hotkey: '4', group: 'weapon' },
  { action: 'skill_light_beam', label: playerStats.skills.skill_light_beam.label, hotkey: '5', group: 'weapon' },
  { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
  { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
  { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
];

const GUNNER_BUTTONS: ActionButtonDef[] = [
  { action: 'shoot', label: gunnerStats.skills.shoot.label, hotkey: 'J', group: 'weapon' },
  { action: 'gun_pierce_recoil', label: gunnerStats.skills.gun_pierce_recoil.label, hotkey: '1', group: 'weapon' },
  { action: 'gun_bazooka', label: gunnerStats.skills.gun_bazooka.label, hotkey: '2', group: 'weapon' },
  { action: 'gun_shotgun', label: gunnerStats.skills.gun_shotgun.label, hotkey: '3', group: 'weapon' },
  { action: 'gun_flamethrower', label: gunnerStats.skills.gun_flamethrower.label, hotkey: '4', group: 'weapon' },
  { action: 'gun_grenade_trio', label: gunnerStats.skills.gun_grenade_trio.label, hotkey: '5', group: 'weapon' },
  { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
  { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
];

export function ActionBar({
  heroClass,
  activeState,
  cooldowns,
  ammo,
  maxAmmo,
  reloadRemaining,
  onTriggerAction,
}: ActionBarProps) {
  const buttons = heroClass === 'gunner' ? GUNNER_BUTTONS : ARCHER_BUTTONS;
  const weaponButtons = buttons.filter((b) => b.group === 'weapon');
  const stanceButtons = buttons.filter((b) => b.group === 'stance');

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/80 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-400">
            {heroClass === 'gunner' ? 'Gunner Arsenal' : 'Archer Bow'}
          </span>
          {weaponButtons.map((btn) => {
            const cd = cooldowns[btn.action] ?? 0;
            const isActive = activeState === btn.action;
            const isReloadBlocked =
              heroClass === 'gunner' &&
              (btn.action === 'shoot' || btn.action === 'gun_pierce_recoil') &&
              reloadRemaining > 0;
            const isCooling = cd > 0.05 || isReloadBlocked;
            return (
              <button
                key={btn.action}
                type="button"
                onClick={() => onTriggerAction(btn.action)}
                disabled={isCooling}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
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
                  {isReloadBlocked
                    ? `Reload ${reloadRemaining.toFixed(1)}s`
                    : cd > 0.05
                    ? `${cd.toFixed(1)}s`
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
