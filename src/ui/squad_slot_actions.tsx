import { runtimeConfig } from '../shared/runtime_config';
import type { HeroSlotId, HeroSummary } from '../shared/types';

interface SquadSlotActionsProps {
  hero: HeroSummary;
  slotId: HeroSlotId;
  isFixedPost: boolean;
  onNudgePosition: (slotId: HeroSlotId, dx: number, dy: number) => void;
  onToggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
}

export function SquadSlotActions({
  hero,
  slotId,
  isFixedPost,
  onNudgePosition,
  onToggleHeroSkill,
}: SquadSlotActionsProps) {
  return (
    <>
      {!isFixedPost && (
        <div className="flex items-center gap-1 pt-0.5">
          <button type="button" onClick={() => onNudgePosition(slotId, -16, 0)} className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer">←</button>
          <button type="button" onClick={() => onNudgePosition(slotId, 16, 0)} className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer">→</button>
          <button type="button" onClick={() => onNudgePosition(slotId, 0, -18)} className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer">↑</button>
          <button type="button" onClick={() => onNudgePosition(slotId, 0, 18)} className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer">↓</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1 border-t border-slate-800/70 pt-1.5">
        <span className="text-[10px] text-slate-400">Skill:</span>
        {Object.entries(runtimeConfig[hero.heroClass].skills)
          .filter(([skillKey]) => skillKey !== 'shoot')
          .map(([skillKey, skillCfg]) => {
            const globalOff = skillCfg.enabled === false;
            const instanceOff = hero.disabledSkills?.includes(skillKey) ?? false;
            const enabled = !globalOff && !instanceOff;
            return (
              <button
                key={skillKey}
                type="button"
                disabled={globalOff}
                title={`${skillCfg.label}: ${
                  globalOff ? 'Đang tắt trong Settings' : enabled ? 'Đang bật (nhấn để tắt)' : 'Đang tắt (nhấn để bật)'
                }`}
                onClick={() => onToggleHeroSkill(hero.id, skillKey, instanceOff)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                  globalOff
                    ? 'bg-slate-900 text-slate-600 line-through cursor-not-allowed'
                    : enabled
                    ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-500 line-through hover:bg-slate-700'
                }`}
              >
                {skillCfg.hotkey}
              </button>
            );
          })}
      </div>
    </>
  );
}
