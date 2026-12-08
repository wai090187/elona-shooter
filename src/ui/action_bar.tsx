import playerStats from '../features/player/stats.json';
import type { PlayerActionState } from '../shared/types';

interface ActionBarProps {
  activeState: PlayerActionState;
  cooldowns: Record<string, number>;
  onTriggerAction: (action: PlayerActionState) => void;
}

interface ActionButtonDef {
  action: PlayerActionState;
  label: string;
  hotkey: string;
  group: 'stance' | 'bow';
}

const ACTION_BUTTONS: ActionButtonDef[] = [
  { action: 'shoot', label: playerStats.skills.shoot.label, hotkey: 'J', group: 'bow' },
  { action: 'quick_shot', label: playerStats.skills.quick_shot.label, hotkey: 'Q', group: 'bow' },
  { action: 'skill_ice_pierce', label: playerStats.skills.skill_ice_pierce.label, hotkey: '1', group: 'bow' },
  { action: 'skill_ice_rain', label: playerStats.skills.skill_ice_rain.label, hotkey: '2', group: 'bow' },
  { action: 'skill_fire_phoenix', label: playerStats.skills.skill_fire_phoenix.label, hotkey: '3', group: 'bow' },
  { action: 'skill_wind_volley', label: playerStats.skills.skill_wind_volley.label, hotkey: '4', group: 'bow' },
  { action: 'skill_light_beam', label: playerStats.skills.skill_light_beam.label, hotkey: '5', group: 'bow' },
  { action: 'jump', label: 'Jump', hotkey: 'Space', group: 'stance' },
  { action: 'hurt', label: 'Hurt', hotkey: 'H', group: 'stance' },
  { action: 'death', label: 'Defeat', hotkey: 'K', group: 'stance' },
];

export function ActionBar({ activeState, cooldowns, onTriggerAction }: ActionBarProps) {
  const bowButtons = ACTION_BUTTONS.filter((b) => b.group === 'bow');
  const stanceButtons = ACTION_BUTTONS.filter((b) => b.group === 'stance');

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/80 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-400">Bow & Skills</span>
          {bowButtons.map((btn) => {
            const cd = cooldowns[btn.action] ?? 0;
            const isActive = activeState === btn.action;
            const isCooling = cd > 0.05;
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
                  {isCooling ? `${cd.toFixed(1)}s` : btn.hotkey}
                </span>
              </button>
            );
          })}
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
