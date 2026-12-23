import { useState } from 'react';
import type { HeroDamageReport } from '../../features/combat/damage_tracker';
import { formatDamageNum } from '../damage_summary_detail';

interface MapClearDamageRowProps {
  report: HeroDamageReport;
  sharePercent: number;
  barColor: string;
}

export function MapClearDamageRow({ report, sharePercent, barColor }: MapClearDamageRowProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative rounded-lg border border-slate-800 bg-slate-950/75 px-3.5 py-2.5 transition-colors hover:border-amber-500/50"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      tabIndex={0}
    >
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold text-slate-100">{report.displayName}</span>
          <span className="text-[11px] text-slate-400">{report.slotLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
          <span className="text-slate-300">{formatDamageNum(report.totalDamageDealt)} dame</span>
          <span className="w-14 text-right font-bold text-amber-300">{sharePercent.toFixed(1)}%</span>
        </div>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.max(report.totalDamageDealt > 0 ? 2 : 0, Math.min(100, sharePercent))}%` }}
        />
      </div>

      {hovered && (
        <div
          role="tooltip"
          className="absolute bottom-full left-0 right-0 z-30 mb-2 rounded-lg border border-amber-500/40 bg-slate-950/98 p-3 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5 text-[11px]">
            <span className="font-bold text-amber-300">{report.displayName} — Chi tiết sát thương</span>
            <span className="font-mono tabular-nums text-slate-300">
              {report.totalHits} hit · {report.critHits} chí mạng · Nhận {formatDamageNum(report.totalDamageTaken)} dame
            </span>
          </div>
          {report.sources.length === 0 ? (
            <p className="mt-2 text-[11px] text-slate-400">Hỗ trợ đồng đội (không gây sát thương trực tiếp).</p>
          ) : (
            <div className="mt-2 space-y-1 text-[11px]">
              {report.sources.map((src) => {
                const pct = report.totalDamageDealt > 0 ? (src.damage / report.totalDamageDealt) * 100 : 0;
                return (
                  <div key={src.sourceKey} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans text-slate-200">{src.label}</span>
                    <span className="text-amber-200">
                      {formatDamageNum(src.damage)} ({pct.toFixed(1)}%) · {src.hits} hit · {src.crits} crit
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
