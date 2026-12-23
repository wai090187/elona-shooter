import type { MapDamageSummary } from '../features/combat/damage_tracker';
import { formatDamageNum } from './damage_summary_detail';

interface DamageMapSelectorProps {
  mapSummaries: readonly MapDamageSummary[];
  currentMapNumber: number;
  selectedMap: number | 'all';
  onSelectMap: (map: number | 'all') => void;
}

export function DamageMapSelector({
  mapSummaries,
  currentMapNumber,
  selectedMap,
  onSelectMap,
}: DamageMapSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/40 px-5 py-2.5">
      <span className="text-xs font-medium text-slate-400">Thống kê theo:</span>
      <button
        type="button"
        onClick={() => onSelectMap('all')}
        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          selectedMap === 'all'
            ? 'bg-amber-500 text-slate-950 font-semibold'
            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
        }`}
      >
        Tất cả Map
      </button>

      {mapSummaries.map((entry) => {
        const isSelected = selectedMap === entry.mapNumber;
        const isCurrent = entry.mapNumber === currentMapNumber;
        return (
          <button
            key={entry.mapNumber}
            type="button"
            onClick={() => onSelectMap(entry.mapNumber)}
            title={`Map ${entry.mapNumber}: Gây ${formatDamageNum(entry.totalDamageDealt)} · Nhận ${formatDamageNum(entry.totalDamageTaken)}`}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
              isSelected
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <span>
              Map {entry.mapNumber}
              {isCurrent ? ' (Hiện tại)' : ''}
            </span>
            <span className={isSelected ? 'text-slate-900' : 'text-amber-300'}>
              {formatDamageNum(entry.totalDamageDealt)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
