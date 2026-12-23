import { ArrowRight, Sparkles, Trophy } from 'lucide-react';
import type { MapClearUiState } from '../../core/engine_types';
import { formatDamageNum } from '../damage_summary_detail';
import { MapClearDamageRow } from './map_clear_damage_row';
import { VictoryConfettiCanvas } from './victory_confetti_canvas';

const BAR_COLORS = [
  'bg-amber-400',
  'bg-sky-400',
  'bg-emerald-400',
  'bg-rose-400',
  'bg-violet-400',
  'bg-orange-400',
];

interface MapClearOverlayProps {
  state: MapClearUiState | null;
  onContinue: () => void;
}

export function MapClearOverlay({ state, onContinue }: MapClearOverlayProps) {
  if (!state) return null;

  const sorted = [...state.reports].sort((a, b) => b.totalDamageDealt - a.totalDamageDealt);
  const totalTeamDamage = sorted.reduce((sum, r) => sum + r.totalDamageDealt, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Hoàn thành Map ${state.mapNumber}`}
    >
      <VictoryConfettiCanvas />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40">
            <Trophy className="h-8 w-8" />
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            {state.completedAllMaps ? 'Chinh phục toàn bộ hành trình' : 'Chiến thắng xuất sắc'}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            {state.completedAllMaps
              ? `VƯỢT QUA TẤT CẢ ${state.mapNumber} MAP!`
              : `HOÀN THÀNH MAP ${state.mapNumber}`}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Tổng sát thương toàn đội:{' '}
            <span className="font-mono font-semibold tabular-nums text-amber-200">
              {formatDamageNum(totalTeamDamage)}
            </span>{' '}
            · Rê chuột vào từng tướng để xem chi tiết
          </p>
        </div>

        <div className="mt-5 max-h-[44vh] space-y-2.5 overflow-y-visible pr-0.5">
          {sorted.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
              Chưa có dữ liệu sát thương ở map này.
            </div>
          ) : (
            sorted.map((report, idx) => {
              const share = totalTeamDamage > 0 ? (report.totalDamageDealt / totalTeamDamage) * 100 : 0;
              return (
                <MapClearDamageRow
                  key={report.heroId}
                  report={report}
                  sharePercent={share}
                  barColor={BAR_COLORS[idx % BAR_COLORS.length]}
                />
              );
            })
          )}
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Tiếp tục · Quản lý Castle
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
