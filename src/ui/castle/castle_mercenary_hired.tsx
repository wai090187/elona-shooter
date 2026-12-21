import { RotateCcw, Trash2 } from 'lucide-react';
import type { LoadedMercenaryAtlas } from '../../features/mercenaries/mercenary_atlas';
import type { HiredMercenarySnapshot } from '../../shared/mercenary_types';

interface CastleMercenaryHiredListProps {
  hired: readonly HiredMercenarySnapshot[];
  atlas?: LoadedMercenaryAtlas;
  totalCopper: number;
  onRebuy: (mercId: string) => void;
  onDismiss: (mercId: string) => void;
}

export function CastleMercenaryHiredList({
  hired,
  atlas,
  totalCopper,
  onRebuy,
  onDismiss,
}: CastleMercenaryHiredListProps) {
  if (hired.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
      <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Lính đang phục vụ ({hired.length})
      </h4>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {hired.map((m) => {
          const portrait = atlas?.getPortraitUrl(m.kind);
          const canRebuy = !m.alive && totalCopper >= m.rebuyCostCopper;
          const expPct = m.expToNextLevel > 0 ? Math.min(100, Math.round((m.exp / m.expToNextLevel) * 100)) : 0;
          return (
            <div key={m.id} className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-950 ${!m.alive ? 'opacity-50 grayscale' : ''}`}>
                    {portrait && <img src={portrait} alt={m.name} className="h-8 w-8 object-contain" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-slate-100">{m.name}</span>
                      <span className="rounded bg-amber-500/15 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                        Lv.{m.level}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-400">
                      HP {m.maxHp} · DMG {m.damage} · {m.dailySalaryCopper}Đ/ngày
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                      <span className={!m.alive ? 'text-rose-300' : 'text-amber-300/90'}>
                        {!m.alive
                          ? 'Đã tử trận'
                          : m.revivesOnNextMap
                            ? 'Hồi sinh khi qua map'
                            : m.revivesLeft > 0
                              ? `Còn ${m.revivesLeft} hồi sinh`
                              : '1 mạng'}
                      </span>
                      <span className="font-mono text-[9px] text-slate-500">EXP {m.exp}/{m.expToNextLevel}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDismiss(m.id)}
                  title="Cho nghỉ việc"
                  className="rounded-md bg-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="h-1 w-full overflow-hidden rounded bg-slate-800">
                <div className="h-full bg-amber-400" style={{ width: `${expPct}%` }} />
              </div>
              {!m.alive && (
                <button
                  type="button"
                  disabled={!canRebuy}
                  onClick={() => onRebuy(m.id)}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    canRebuy
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  Mua lại · {m.rebuyCostCopper}Đ
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
