import { getHeroSkillUnlockLevel, isHeroSkillUnlocked } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass, PlayerActionState } from '../shared/types';
import { getHeroActionButtons, getHeroArsenalTitle } from './action_bar_buttons';

interface ActionBarProps {
  heroClass: HeroClass;
  heroLevel: number;
  activeState: PlayerActionState;
  cooldowns: Record<string, number>;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  disabledSkills?: readonly string[];
  skillLevels?: Readonly<Record<string, number>>;
  allSkillsUnlocked?: boolean;
  onTriggerAction: (action: PlayerActionState) => void;
}

export function ActionBar({
  heroClass,
  heroLevel,
  activeState,
  cooldowns,
  ammo,
  maxAmmo,
  reloadRemaining,
  disabledSkills,
  skillLevels,
  allSkillsUnlocked,
  onTriggerAction,
}: ActionBarProps) {
  const buttons = getHeroActionButtons(heroClass);
  const weaponButtons = buttons.filter((b) => b.group === 'weapon');
  const stanceButtons = buttons.filter((b) => b.group === 'stance');

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/80 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-400">
            {getHeroArsenalTitle(heroClass)}
          </span>
          {weaponButtons.map((btn) => {
            const cd = cooldowns[btn.action] ?? 0;
            const isActive = activeState === btn.action;
            const skillCfg = runtimeConfig[heroClass].skills[btn.action];
            const unlockLv = getHeroSkillUnlockLevel(heroClass, btn.action);
            const isLocked = !allSkillsUnlocked && !isHeroSkillUnlocked(heroClass, btn.action, heroLevel);
            const isSkillDisabled =
              skillCfg?.enabled === false || Boolean(disabledSkills?.includes(btn.action));
            const skillLv = skillLevels?.[btn.action] ?? 1;
            const isReloadBlocked =
              heroClass === 'gunner' &&
              (btn.action === 'shoot' || btn.action === 'gun_pierce_recoil') &&
              reloadRemaining > 0;
            const isCooling = cd > 0.05 || isReloadBlocked || isSkillDisabled || isLocked;
            return (
              <button
                key={btn.action}
                type="button"
                onClick={() => onTriggerAction(btn.action)}
                disabled={isCooling}
                title={isLocked ? `Mở khóa ở Lv.${unlockLv}` : `${btn.label} (Lv.${skillLv})`}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isLocked
                    ? 'bg-slate-900/80 text-slate-500 cursor-not-allowed'
                    : isSkillDisabled
                    ? 'bg-slate-900/70 text-slate-600 line-through cursor-not-allowed'
                    : isActive
                    ? 'bg-amber-500 text-slate-950'
                    : isCooling
                    ? 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                <span>
                  {btn.label}
                  {!isLocked && skillLv > 1 ? ` Lv.${skillLv}` : ''}
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-slate-900' : isLocked ? 'text-amber-400/80' : 'text-slate-400'
                  }`}
                >
                  {isLocked
                    ? `Lv.${unlockLv}`
                    : isSkillDisabled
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
