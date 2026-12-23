import type { GearStatRoll } from '../../shared/castle_types';

export function formatDeltaTone(roll: GearStatRoll): { text: string; cls: string; rowBg: string } {
  const pct = roll.deltaPercent;
  if (pct === 0) return { text: '0%', cls: 'text-slate-400', rowBg: 'bg-slate-900/40' };
  const beneficial = roll.lowerIsBetter ? pct < 0 : pct > 0;
  const sign = pct > 0 ? '+' : '';
  return {
    text: `${sign}${pct}%`,
    cls: beneficial ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold',
    rowBg: beneficial ? 'bg-emerald-950/35' : 'bg-rose-950/35',
  };
}

export function StatRollList({ stats }: { stats: readonly GearStatRoll[] }) {
  return (
    <div className="mt-3 space-y-1 border-t border-slate-800 pt-2.5">
      {stats.map((roll) => {
        const tone = formatDeltaTone(roll);
        const unit = roll.unit ?? '';
        const noBaseDodge = roll.key === 'dodgeChancePercent' && roll.baseValue === 0;
        return (
          <div
            key={roll.key}
            className={`flex items-center justify-between gap-2 rounded px-2 py-1 text-[11px] ${tone.rowBg}`}
          >
            <span className="text-slate-300">{roll.label}</span>
            <span className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
              <span className="font-semibold text-slate-100">
                {roll.finalValue}{unit}
              </span>
              <span className="text-[10px] text-slate-500">
                (gốc {roll.baseValue}{unit})
              </span>
              <span className={`min-w-[44px] text-right ${tone.cls}`}>
                {noBaseDodge ? '0%' : tone.text}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
